import axios from 'axios';
import fs from 'fs/promises';

const BASE_URL = 'https://api.mcsrranked.com';
const NICKNAME = 'pinamejeff';

async function main() {
    try {
        console.log(`Fetching matches for ${NICKNAME}...`);
        const matchesRes = await axios.get(`${BASE_URL}/users/${NICKNAME}/matches?count=5`);
        const matches = matchesRes.data.data;

        let output = `Overworld Type Analysis for user: ${NICKNAME}\n`;
        output += `Timestamp: ${new Date().toISOString()}\n\n`;

        for (const m of matches) {
            output += `Match ID: ${m.id}\n`;
            try {
                const detailRes = await axios.get(`${BASE_URL}/matches/${m.id}`);
                const matchData = detailRes.data.data;
                const timelines = matchData.timelines || [];

                // Sort timelines
                const sortedTimelines = [...timelines].sort((a, b) => a.time - b.time);

                output += `  Timeline Events:\n`;
                sortedTimelines.forEach(t => {
                    output += `    - [${t.time}] ${t.type} ${JSON.stringify(t)}\n`;
                });

                output += `\n`;

            } catch (e) {
                output += `  Error fetching details for match ${m.id}: ${e.message}\n`;
            }
        }

        await fs.writeFile('debug_overworld_dump.txt', output);
        console.log('Analysis written to debug_overworld_dump.txt');

    } catch (e) {
        console.error("Error running script:", e);
    }
}

main();
