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
    const { name, description, game, matchFormat, format, startDate, endDate, rules } = req.body;

    const tournament = new Tournament({
        name,
        description,
        organizer: req.user._id,
        game,
        matchFormat,
        format,
        startDate,
        endDate,
        rules,
        entryFee: req.body.entryFee || 0,
        basePrizePool: req.body.basePrizePool || 0
    });

    try {
        const createdTournament = await tournament.save();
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

        res.status(200).json({ message: 'Successfully registered team for tournament' });
    } catch (err) {
        next(err);
    }
});




const Match = require('../models/Match');

const generateMatches = async (tournament) => {
    const teams = tournament.participants;
    const generatedMatches = [];
    
    for (let i = 0; i < teams.length; i += 2) {
        if (i + 1 < teams.length) {
            const match = new Match({
                tournamentId: tournament._id,
                teamA: teams[i],
                teamB: teams[i + 1],
                round: 1,
                status: 'pending'
            });
            await match.save();
            generatedMatches.push(match);
        }
    }
    
    tournament.matches = generatedMatches.map(m => m._id);
    await tournament.save();
    return generatedMatches;
};

router.post('/:id/generate-matches', protect, organizer, async (req, res, next) => {
    try {
        const tournament = await Tournament.findById(req.params.id);
        if (!tournament) {
            return res.status(404).json({ message: 'Tournament not found' });
        }
        
        const matches = await generateMatches(tournament);
        
        res.status(200).json({ message: 'Matches generated successfully', matches });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
