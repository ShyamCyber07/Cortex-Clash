const express = require('express');
const router = express.Router();
const Tournament = require('../models/Tournament');
const Team = require('../models/Team');
const { protect, organizer } = require('../middleware/authMiddleware');
const { deductTournamentEntryFee } = require('../services/escrowService');
const { blockNewTournaments, blockEntryFeeRegistration } = require('../middleware/protectionMiddleware');




router.get('/', async (req, res, next) => {
    try {
        const tournaments = await Tournament.find()
            .populate('organizer', 'username')
            .populate('game', 'name icon');
        res.json(tournaments);
    } catch (err) {
        next(err);
    }
});




router.post('/', protect, organizer, blockNewTournaments, async (req, res, next) => {
    const { 
        name, 
        description, 
        game, 
        matchFormat, 
        format, 
        registrationOpenDate, 
        registrationCloseDate, 
        tournamentStartDate, 
        tournamentEndDate, 
        rules 
    } = req.body;

    if (!registrationOpenDate || !registrationCloseDate || !tournamentStartDate || !tournamentEndDate) {
        return res.status(400).json({ message: 'All four registration and tournament dates are required.' });
    }

    const regOpen = new Date(registrationOpenDate);
    const regClose = new Date(registrationCloseDate);
    const tourStart = new Date(tournamentStartDate);
    const tourEnd = new Date(tournamentEndDate);

    if (isNaN(regOpen.getTime()) || isNaN(regClose.getTime()) || isNaN(tourStart.getTime()) || isNaN(tourEnd.getTime())) {
        return res.status(400).json({ message: 'Invalid date format provided.' });
    }

    if (regOpen >= regClose) {
        return res.status(400).json({ message: 'Registration open date must be before registration close date.' });
    }
    if (regClose > tourStart) {
        return res.status(400).json({ message: 'Registration close date must be on or before tournament start date.' });
    }
    if (tourStart >= tourEnd) {
        return res.status(400).json({ message: 'Tournament start date must be before tournament end date.' });
    }

    const tournament = new Tournament({
        name,
        description,
        organizer: req.user._id,
        game,
        matchFormat,
        format,
        registrationOpenDate: regOpen,
        registrationCloseDate: regClose,
        tournamentStartDate: tourStart,
        tournamentEndDate: tourEnd,
        rules,
        entryFee: req.body.entryFee || 0,
        basePrizePool: req.body.basePrizePool || 0
    });

    try {
        const createdTournament = await tournament.save();

        // Trigger notification
        const { sendNotification } = require('../services/notificationService');
        sendNotification({
            title: 'New Tournament Created',
            message: `A new tournament "${createdTournament.name}" is now open for registration!`,
            type: 'tournament_created',
            relatedId: createdTournament._id
        }).catch(err => console.error('[Tournament Notification Error]', err.message));

        res.status(201).json(createdTournament);
    } catch (err) {
        next(err);
    }
});




router.get('/:id', async (req, res, next) => {
    try {
        const tournament = await Tournament.findById(req.params.id)
            .populate('organizer', 'username email')
            .populate('game') 
            .populate({
                path: 'matches',
                populate: { path: 'participants winner' }
            });

        if (tournament) {
            res.json(tournament);
        } else {
            res.status(404).json({ message: 'Tournament not found' });
        }
    } catch (err) {
        next(err);
    }
});





router.post('/:id/register', protect, blockEntryFeeRegistration, async (req, res, next) => {
    try {
        const tournament = await Tournament.findById(req.params.id);

        if (!tournament) {
            return res.status(404).json({ message: 'Tournament not found' });
        }

        if (tournament.status !== 'open') {
            return res.status(400).json({ message: 'Tournament functionality is locked or finished' });
        }

        const team = await Team.findOne({ members: req.user._id });
        if (!team) {
            return res.status(400).json({ message: 'You must be in a team to register for a tournament' });
        }
        if (team.captain.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Only team captains can register the team for a tournament' });
        }

        if (tournament.participants.some(p => p.toString() === team._id.toString())) {
            return res.status(400).json({ message: 'Team is already registered for this tournament' });
        }

        if (tournament.participants.length >= tournament.maxParticipants) {
            return res.status(400).json({ message: 'Tournament is full' });
        }

        
        try {
            await deductTournamentEntryFee(req.user._id, tournament._id);
        } catch (feeError) {
        next(feeError);
    }

        tournament.participants.push(team._id);
        await tournament.save();

        // Send Notifications
        const { sendNotification } = require('../services/notificationService');
        
        // Notify organizer
        sendNotification({
            userId: tournament.organizer,
            title: 'New Participant Joined',
            message: `Team "${team.name}" has registered for your tournament "${tournament.name}".`,
            type: 'participant_joined',
            relatedId: tournament._id
        }).catch(err => console.error('[Organizer Notification Error]', err.message));

        // Notify all team members
        if (team.members && team.members.length > 0) {
            for (const memberId of team.members) {
                sendNotification({
                    userId: memberId,
                    title: 'Registered for Tournament',
                    message: `Your team "${team.name}" has successfully registered for tournament "${tournament.name}".`,
                    type: 'participant_joined',
                    relatedId: tournament._id
                }).catch(err => console.error('[Member Notification Error]', err.message));
            }
        }

        res.status(200).json({ message: 'Successfully registered team for tournament' });
    } catch (err) {
        next(err);
    }
});




const Match = require('../models/Match');
const bracketEngine = require('../services/bracketEngine');

router.post('/:id/generate-matches', protect, organizer, async (req, res, next) => {
    try {
        const tournament = await Tournament.findById(req.params.id);
        if (!tournament) {
            return res.status(404).json({ message: 'Tournament not found' });
        }
        
        const matches = await bracketEngine.generateTournamentBracket(tournament._id);
        
        res.status(200).json({ message: 'Matches generated successfully', matches });
    } catch (err) {
        next(err);
    }
});

router.get('/:id/bracket', async (req, res, next) => {
    try {
        const tournament = await Tournament.findById(req.params.id);
        if (!tournament) {
            return res.status(404).json({ message: 'Tournament not found' });
        }

        const matches = await Match.find({ tournamentId: tournament._id })
            .populate('teamA', 'name logo')
            .populate('teamB', 'name logo')
            .populate('winner', 'name logo')
            .sort({ round: 1, createdAt: 1 });

        const bracketData = {
            format: tournament.format,
            upper: {},
            lower: {},
            final: {}
        };

        matches.forEach(match => {
            const bracketType = match.bracket || 'upper';
            const roundNum = match.round;

            if (!bracketData[bracketType][roundNum]) {
                bracketData[bracketType][roundNum] = [];
            }
            bracketData[bracketType][roundNum].push(match);
        });

        res.status(200).json(bracketData);
    } catch (err) {
        next(err);
    }
});

module.exports = router;
