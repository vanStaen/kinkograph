import fs from "fs";
import pg from "pg";
import path from "path";
import dotenv from "dotenv";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: __dirname + "/./../../.env" });

// init Postgres
const client = new pg.Client({
    connectionString: process.env.DATABASE_URL,
    ssl: true,
});
process.env.NODE_TLS_REJECT_UNAUTHORIZED = 0; // This bypasses the SSL verification

// Connect to Postgres 
client.connect(err => {
    if (err) {
        console.error('connection error', err.stack)
    } else {
        console.log('Connected to postgres db!')
    }
})

// Fetch content from db
const fetchDatabaseContent = async (table) => {
    try {
        const pictures = await client.query(`SELECT * FROM ${table};`);
        return pictures.rows;
    } catch (err) {
        console.log({ error: `${err})`, });
    }
}

// Write Backup file 
const writeBackupFile = async () => {
    try {
        const today = new Date();
        const year = today.getFullYear();
        const month = today.getMonth() + 1; //Start from 0
        const day = today.getDate();
        const databasePictureContent = await fetchDatabaseContent('pictures');
        const databaseTagsContent = await fetchDatabaseContent('tags');
        const databaseUsersContent = await fetchDatabaseContent('users');
        const filenamePic = `${day}-${month}-${year}_picture_db.json`;
        const filenameTag = `${day}-${month}-${year}_tag_db.json`;
        const filenameUser = `${day}-${month}-${year}_user_db.json`;
        fs.writeFileSync(`../../../database-backups/kinkograph/${filenamePic}`, JSON.stringify(databasePictureContent));
        fs.writeFileSync(`../../../database-backups/kinkograph/${filenameTag}`, JSON.stringify(databaseTagsContent));
        fs.writeFileSync(`../../../database-backups/kinkograph/${filenameUser}`, JSON.stringify(databaseUsersContent));
        console.log("Backup Success!")
    } catch (err) {
        console.log({ error: `${err})`, });
    }
};

// Write Backup file 
const excecuteScript = async () => {
    try {
        await writeBackupFile();
        client.end();
    } catch (err) {
        console.log({ error: `${err})`, });
    }
};

// Running the script
excecuteScript();
