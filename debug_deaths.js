import axios from 'axios';
import fs from 'fs/promises';

const BASE_URL = 'https://api.mcsrranked.com';
const NICKNAME = 'pinamejeff';

async function main() {
    try {
        let output = `Verification Analysis for user: ${NICKNAME}\n`;
        output += `Timestamp: ${new Date().toISOString()}\n`;
        output += `Logic: Sorted Timelines + Most Recent Location Event\n\n`;

        console.log(`Fetching matches for ${NICKNAME}...`);
        const matchesRes = await axios.get(`${BASE_URL}/users/${NICKNAME}/matches?page=0&count=10`);
        const matches = matchesRes.data.data;

        output += `Found ${matches.length} matches.\n`;

        const stats = { Overworld: 0, Nether: 0, Bastion: 0, Fortress: 0, End: 0 };

        for (const m of matches) {
            output += `\n--------------------------------------------------\n`;
            output += `Match ID: ${m.id}\n`;
            try {
                const detailRes = await axios.get(`${BASE_URL}/matches/${m.id}`);
                const matchData = detailRes.data.data;
                const timelines = matchData.timelines || [];

                // --- NEW LOGIC START ---
                // 1. Sort timelines
                const sortedTimelines = [...timelines].sort((a, b) => a.time - b.time);

                // 2. Find death event
                const deathEvent = sortedTimelines.find(t => t.type === 'projectelo.timeline.death' || t.type === 'projectelo.timeline.death_spawnpoint');

                if (deathEvent) {
                    output += `  Death Event Found: ${deathEvent.type} at ${deathEvent.time}\n`;
                    const eventIndex = sortedTimelines.indexOf(deathEvent);

                    // 3. Get preceding events (newest first)
                    const precedingEvents = sortedTimelines.slice(0, eventIndex).reverse();

                    let location = 'Overworld';
                    const locationMap = {
                        'story.enter_the_end': 'End',
                        'nether.find_fortress': 'Fortress',
                        'nether.find_bastion': 'Bastion',
                        'story.enter_the_nether': 'Nether'
                    };

                    // 4. Find first matching location event
                    let foundEvent = null;
                    for (const event of precedingEvents) {
                        if (locationMap[event.type]) {
                            location = locationMap[event.type];
                            foundEvent = event.type;
                            break;
                        }
                    }
                    stats[location]++;
                    output += `  [Fixed Logic] Location: ${location} (Triggered by: ${foundEvent || 'None'})\n`;

                } else {
                    output += '  No death event found.\n';
                }
                // --- NEW LOGIC END ---

            } catch (e) {
                output += `  Error fetching details for match ${m.id}: ${e.message}\n`;
            }
        }

        output += `\n--------------------------------------------------\n`;
        output += `Final Stats Summary:\n`;
        output += JSON.stringify(stats, null, 2);

        await fs.writeFile('debug_result_fixed.txt', output);
        console.log('Verification analysis written to debug_result_fixed.txt');

    } catch (e) {
        console.error("Error running script:", e);
    }
}

main();
