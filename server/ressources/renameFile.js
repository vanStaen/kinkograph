import jsondata from './db_backup_02072024.json' assert { type: 'json' };
import fs from "fs";

const fileTotal = jsondata.length;
let fileDoneCounter = 0;

const runDeleteAllFile = async () => {
    for (const data of jsondata) {
        const name = data.url_original.split('/')[3];
        const id = data.id;

        console.log('id', id);
        console.log('name', name);
        fs.rename(`./pictures/${id}.png`, `./pictures/${name}`, function (err) {
            if (err) console.log('Error: ' + err);
        });

        fileDoneCounter++;
        // console.log(`${fileDoneCounter} / ${fileTotal}`);
    }
}

runDeleteAllFile();