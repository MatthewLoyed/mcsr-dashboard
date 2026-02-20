import React from 'react';
import { useNavigate } from 'react-router-dom';
import PlayerSearch from '../components/PlayerSearch';

const Home = () => {
    return (
        <div className="flex flex-col items-center justify-center min-h-[80vh] text-center space-y-8">
            <div className="space-y-4 max-w-2xl">
                <h1 className="text-5xl md:text-7xl font-bold tracking-tighter text-white">
                    Master Your <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-cyan-400">Time Loss</span>
                </h1>
                <p className="text-xl text-neutral-400">
                    Advanced analytics for MCSR Ranked. Track deaths, analyze splits, and improve your speedrunning consistency.
                </p>
            </div>

            {/* Search */}
            <PlayerSearch variant="hero" autoFocus={true} />

            <div className="pt-12 grid grid-cols-1 md:grid-cols-3 gap-8 text-neutral-400 max-w-4xl w-full">
                <div className="p-6 rounded-2xl bg-neutral-900/30 border border-white/5 hover:border-emerald-500/20 transition-colors">
                    <h3 className="text-white font-semibold mb-2">Death Analysis</h3>
                    <p>Pinpoint exactly where runs die—Bastion, Fortress, or End.</p>
                </div>
                <div className="p-6 rounded-2xl bg-neutral-900/30 border border-white/5 hover:border-emerald-500/20 transition-colors">
                    <h3 className="text-white font-semibold mb-2">Split Breakdown</h3>
                    <p>Compare your Nether entry and structure times against global averages.</p>
                </div>
                <div className="p-6 rounded-2xl bg-neutral-900/30 border border-white/5 hover:border-emerald-500/20 transition-colors">
                    <h3 className="text-white font-semibold mb-2">Winrate Tracking</h3>
                    <p>Visualize your performance trend over the season.</p>
                </div>
            </div>
        </div>
    );
};

export default Home;
