const express = require('express');
const router = express.Router();
const Team = require('../models/Team');
const { protect } = require('../middleware/authMiddleware');

const emitTeamUpdate = (teamId) => {
    try {
        const io = require('../socket').getIO();
        io.emit('team_update', { teamId: teamId?.toString() });
    } catch (_) {}
};




router.post('/create', protect, async (req, res, next) => {
    try {
        const { name, maxMembers } = req.body;

        const team = new Team({
            name,
            captain: req.user._id,
            members: [req.user._id],
            maxMembers: maxMembers || 4
        });

        const createdTeam = await team.save();
        emitTeamUpdate(createdTeam._id);
        res.status(201).json(createdTeam);
    } catch (err) {
        next(err);
    }
});




router.post('/join', protect, async (req, res, next) => {
    try {
        const { inviteCode } = req.body;
        if (!inviteCode) {
            return res.status(400).json({ message: 'Invite code is required' });
        }

        const team = await Team.findOne({ inviteCode: inviteCode.toUpperCase() });
        if (!team) {
            return res.status(404).json({ message: 'Invalid invite code or team not found' });
        }

        if (team.members.length >= team.maxMembers) {
            return res.status(400).json({ message: 'Team is already full' });
        }

        if (team.members.some(m => m.toString() === req.user._id.toString())) {
            return res.status(400).json({ message: 'You are already a member of this team' });
        }

        team.members.push(req.user._id);
        await team.save();
        emitTeamUpdate(team._id);
        res.status(200).json({ message: 'Successfully joined team', team });
    } catch (err) {
        next(err);
    }
});




router.get('/my-team', protect, async (req, res, next) => {
    try {
        const team = await Team.findOne({ members: req.user._id })
            .populate('captain', 'username')
            .populate('members', 'username');

        if (!team) {
            return res.status(404).json({ message: 'You are not fully part of any team' });
        }
        res.status(200).json(team);
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/teams/remove-member
router.post('/remove-member', protect, async (req, res, next) => {
    try {
        const { memberId } = req.body;
        if (!memberId) {
            return res.status(400).json({ message: 'Member ID is required' });
        }

        // Find the team where current user is captain
        const team = await Team.findOne({ captain: req.user._id });

        if (!team) {
            return res.status(403).json({ message: 'Only team captains can remove members' });
        }

        if (memberId.toString() === req.user._id.toString()) {
            return res.status(400).json({ message: 'Cannot remove yourself using this feature' });
        }

        const memberIndex = team.members.findIndex(m => m.toString() === memberId.toString());
        
        if (memberIndex === -1) {
            return res.status(404).json({ message: 'Member not found in team' });
        }

        team.members.splice(memberIndex, 1);
        await team.save();
        emitTeamUpdate(team._id);
        res.status(200).json({ message: 'Member removed successfully', team });
    } catch (err) {
        next(err);
    }
});

const User = require('../models/User');

// POST /api/v1/teams/invite - Invite a user to the captain's team
router.post('/invite', protect, async (req, res, next) => {
    try {
        const { username } = req.body;
        if (!username) {
            return res.status(400).json({ message: 'Username to invite is required.' });
        }

        const team = await Team.findOne({ captain: req.user._id });
        if (!team) {
            return res.status(403).json({ message: 'Only team captains can invite members.' });
        }

        const targetUser = await User.findOne({ username });
        if (!targetUser) {
            return res.status(404).json({ message: 'User not found.' });
        }

        // Check if user is already in a team
        const targetUserTeam = await Team.findOne({ members: targetUser._id });
        if (targetUserTeam) {
            return res.status(400).json({ message: 'User is already in a team.' });
        }

        // Dispatch team invitation notification
        const { sendNotification } = require('../services/notificationService');
        await sendNotification({
            userId: targetUser._id,
            title: 'Team Invitation',
            message: `You have been invited by ${req.user.username} to join team "${team.name}"! Use invite code "${team.inviteCode}" to join.`,
            type: 'team_invitation',
            relatedId: team._id
        });

        res.json({ success: true, message: `Invitation successfully sent to ${username}.` });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
