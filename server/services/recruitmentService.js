const RecruitmentProfile = require('../models/RecruitmentProfile');
const RecruitmentPost = require('../models/RecruitmentPost');
const Team = require('../models/Team');

/**
 * Creates or updates the recruitment profile for a player.
 * 
 * @param {string} userId - User ID
 * @param {Object} profileData - Profile details (bio, roles, games, availability, experience, lookingForTeam)
 * @returns {Promise<Object>} - The upserted profile
 */
const upsertProfile = async (userId, profileData) => {
    const { bio, roles, games, availability, experience, lookingForTeam } = profileData;

    const updateFields = {};
    if (bio !== undefined) updateFields.bio = bio;
    if (roles !== undefined) updateFields.roles = roles;
    if (games !== undefined) updateFields.games = games;
    if (availability !== undefined) updateFields.availability = availability;
    if (experience !== undefined) updateFields.experience = experience;
    if (lookingForTeam !== undefined) updateFields.lookingForTeam = lookingForTeam;

    const profile = await RecruitmentProfile.findOneAndUpdate(
        { userId },
        { $set: updateFields },
        { new: true, upsert: true }
    );

    return profile;
};

/**
 * Gets a player's recruitment profile by user ID.
 * 
 * @param {string} userId - User ID
 * @returns {Promise<Object|null>} - Recruitment profile details
 */
const getProfileByUserId = async (userId) => {
    return await RecruitmentProfile.findOne({ userId })
        .populate('userId', 'username avatar stats badges')
        .populate('games', 'name slug icon');
};

/**
 * Searches for players looking for teams with filters.
 * 
 * @param {Object} filters - Search filters (gameId, role, availability, experience)
 * @returns {Promise<Array>} - List of profiles matching filters
 */
const searchPlayers = async (filters = {}) => {
    const query = { lookingForTeam: true };

    if (filters.gameId) {
        query.games = filters.gameId;
    }
    if (filters.role) {
        // Match role case-insensitively using regex
        query.roles = { $regex: new RegExp('^' + filters.role + '$', 'i') };
    }
    if (filters.availability) {
        query.availability = filters.availability;
    }
    if (filters.experience) {
        query.experience = filters.experience;
    }

    return await RecruitmentProfile.find(query)
        .populate('userId', 'username avatar stats badges')
        .populate('games', 'name slug icon')
        .sort({ updatedAt: -1 });
};

/**
 * Creates a recruitment post for a team (requires captain authorization).
 * 
 * @param {string} captainId - Requester User ID
 * @param {string} teamId - Team ID
 * @param {Object} postData - Post details (title, description, gameId, rolesRequired)
 * @returns {Promise<Object>} - Created post
 */
const createPost = async (captainId, teamId, postData) => {
    const team = await Team.findById(teamId);
    if (!team) {
        throw new Error('Team not found.');
    }

    if (team.captain.toString() !== captainId.toString()) {
        throw new Error('Unauthorized: Only the team captain can create recruitment posts.');
    }

    const { title, description, gameId, rolesRequired } = postData;
    if (!title || !description || !gameId) {
        throw new Error('Title, description, and gameId are required.');
    }

    const post = new RecruitmentPost({
        teamId,
        captainId,
        gameId,
        title,
        description,
        rolesRequired: rolesRequired || []
    });

    await post.save();
    return post;
};

/**
 * Updates a team recruitment post (requires captain authorization).
 * 
 * @param {string} captainId - Requester User ID
 * @param {string} postId - Post ID
 * @param {Object} postData - Fields to update (title, description, gameId, rolesRequired, status)
 * @returns {Promise<Object>} - Updated post
 */
const updatePost = async (captainId, postId, postData) => {
    const post = await RecruitmentPost.findById(postId);
    if (!post) {
        throw new Error('Recruitment post not found.');
    }

    if (post.captainId.toString() !== captainId.toString()) {
        throw new Error('Unauthorized: Only the team captain who created this post can update it.');
    }

    const { title, description, gameId, rolesRequired, status } = postData;
    if (title !== undefined) post.title = title;
    if (description !== undefined) post.description = description;
    if (gameId !== undefined) post.gameId = gameId;
    if (rolesRequired !== undefined) post.rolesRequired = rolesRequired;
    if (status !== undefined) post.status = status;

    await post.save();
    return post;
};

/**
 * Deletes a team recruitment post (requires captain authorization).
 * 
 * @param {string} captainId - Requester User ID
 * @param {string} postId - Post ID
 * @returns {Promise<Object>} - Deleted post status
 */
const deletePost = async (captainId, postId) => {
    const post = await RecruitmentPost.findById(postId);
    if (!post) {
        throw new Error('Recruitment post not found.');
    }

    if (post.captainId.toString() !== captainId.toString()) {
        throw new Error('Unauthorized: Only the team captain who created this post can delete it.');
    }

    await RecruitmentPost.findByIdAndDelete(postId);
    return { success: true, message: 'Recruitment post deleted successfully.' };
};

/**
 * Retrieves recruitment posts with search filters.
 * 
 * @param {Object} filters - Search filters (gameId, role, status)
 * @returns {Promise<Array>} - List of posts
 */
const getPosts = async (filters = {}) => {
    const query = {};

    // Default to open status unless checking closed posts
    query.status = filters.status || 'open';

    if (filters.gameId) {
        query.gameId = filters.gameId;
    }
    if (filters.role) {
        query.rolesRequired = { $regex: new RegExp('^' + filters.role + '$', 'i') };
    }

    return await RecruitmentPost.find(query)
        .populate('teamId', 'name captain maxMembers')
        .populate('gameId', 'name slug icon')
        .populate('captainId', 'username avatar')
        .sort({ createdAt: -1 });
};

/**
 * Gets a recruitment post by its ID.
 * 
 * @param {string} postId - Post ID
 * @returns {Promise<Object|null>} - Detailed post metadata
 */
const getPostById = async (postId) => {
    return await RecruitmentPost.findById(postId)
        .populate('teamId', 'name captain maxMembers')
        .populate('gameId', 'name slug icon')
        .populate('captainId', 'username avatar');
};

module.exports = {
    upsertProfile,
    getProfileByUserId,
    searchPlayers,
    createPost,
    updatePost,
    deletePost,
    getPosts,
    getPostById
};
