const { originCheck } = require('./config/cors');
let io;

module.exports = {
    init: (httpServer) => {
        io = require('socket.io')(httpServer, {
            cors: {
                origin: originCheck,
                methods: ["GET", "POST"],
                credentials: true
            }
        });

        io.on('connection', (socket) => {
            console.log('Client connected:', socket.id);

            socket.on('join_match', (matchId) => {
                socket.join(`match_${matchId}`);
                console.log(`Socket ${socket.id} joined match_${matchId}`);
            });

            socket.on('leave_match', (matchId) => {
                socket.leave(`match_${matchId}`);
            });

            socket.on('join_user', (userId) => {
                if (userId) {
                    socket.join(`user_${userId}`);
                    console.log(`Socket ${socket.id} joined user_${userId}`);
                }
            });

            socket.on('leave_user', (userId) => {
                if (userId) {
                    socket.leave(`user_${userId}`);
                    console.log(`Socket ${socket.id} left user_${userId}`);
                }
            });

            socket.on('disconnect', () => {
                console.log('Client disconnected');
            });
        });


        return io;
    },
    getIO: () => {
        if (!io) {
            throw new Error('Socket.io not initialized!');
        }
        return io;
    }
};
