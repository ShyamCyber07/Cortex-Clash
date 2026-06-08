const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

// Load environment variables
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const Tournament = require('../models/Tournament');

async function runMigration() {
    const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/';
    console.log(`Connecting to MongoDB at: ${mongoUri}`);

    try {
        await mongoose.connect(mongoUri);
        console.log('Connected to MongoDB successfully.');

        const tournaments = await Tournament.find({});
        console.log(`Found ${tournaments.length} tournament(s) to process.`);

        let migratedCount = 0;
        for (const t of tournaments) {
            let updated = false;

            // 1. Resolve Tournament Start Date
            if (!t.tournamentStartDate) {
                const legacyStartDate = t._doc.startDate || t.startDate;
                t.tournamentStartDate = legacyStartDate ? new Date(legacyStartDate) : (t.createdAt || new Date());
                updated = true;
            }

            // 2. Resolve Tournament End Date
            if (!t.tournamentEndDate) {
                const legacyEndDate = t._doc.endDate || t.endDate;
                t.tournamentEndDate = legacyEndDate ? new Date(legacyEndDate) : new Date(t.tournamentStartDate.getTime() + 2 * 24 * 60 * 60 * 1000);
                updated = true;
            }

            // 3. Resolve Registration Open Date
            if (!t.registrationOpenDate) {
                // Default to 7 days before tournament start
                t.registrationOpenDate = new Date(t.tournamentStartDate.getTime() - 7 * 24 * 60 * 60 * 1000);
                updated = true;
            }

            // 4. Resolve Registration Close Date
            if (!t.registrationCloseDate) {
                // Default to closing right when the tournament start begins
                t.registrationCloseDate = t.tournamentStartDate;
                updated = true;
            }

            if (updated) {
                // Remove legacy status string fields to ensure clean schema compliance
                if (t._doc.status) {
                    t.set('status', undefined);
                }
                
                await t.save();
                console.log(`- Migrated: "${t.name}"`);
                migratedCount++;
            }
        }

        console.log(`Migration finished. Successfully updated ${migratedCount} tournament(s).`);
        process.exit(0);
    } catch (err) {
        console.error('Migration failed:', err);
        process.exit(1);
    }
}

runMigration();
