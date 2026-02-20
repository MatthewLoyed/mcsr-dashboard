import axios from 'axios';
import fs from 'fs/promises';

const BASE_URL = 'https://api.mcsrranked.com';
const NICKNAME = 'pinamejeff';

async function main() {
    try {
        console.log(`Fetching 1 match for ${NICKNAME}...`);
        const matchesRes = await axios.get(`${BASE_URL}/users/${NICKNAME}/matches?count=1`);
        if (matchesRes.data.data.length === 0) return;

        const mId = matchesRes.data.data[0].id;
        console.log(`Inspecting Match ID: ${mId}`);

        const detailRes = await axios.get(`${BASE_URL}/matches/${mId}`);
        const matchData = detailRes.data.data;

        // Dump keys and simple values
        let output = `Match Object Keys for ID ${mId}:\n`;
        Object.entries(matchData).forEach(([key, value]) => {
            if (typeof value === 'object' && value !== null) {
                output += `${key}: [Object/Array] (Keys: ${Object.keys(value).join(', ')})\n`;
            } else {
                output += `${key}: ${value}\n`;
            }
        });

        // Check for specific fields deep inside if present
        if (matchData.tags) output += `\nTags: ${JSON.stringify(matchData.tags)}\n`;

        console.log(output);

    } catch (e) {
        console.error("Error running script:", e);
    }
}

main();
