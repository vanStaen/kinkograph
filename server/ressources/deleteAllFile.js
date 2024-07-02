const jsondata = require('./db_backup_02072024.json');
const deleteFileFromS3 = require('../helpers/deleteFileFromS3');

let fileDoneCounter = 0;
const fileTotal = jsondata.length;

const runDeleteAllFile = async () => {
    for (const data of jsondata) {
        const name = data.url_original.split('/')[3];
        await deleteFileFromS3(name);
        await deleteFileFromS3(`m_${name}`);
        await deleteFileFromS3(`t_${name}`);
        fileDoneCounter++;
        console.log(`${fileDoneCounter} / ${fileTotal}`);
    }
}

runDeleteAllFile();