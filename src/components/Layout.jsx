import React from 'react';
import { Link, Outlet } from 'react-router-dom';
import { BarChart2, Home } from 'lucide-react';
import PlayerSearch from './PlayerSearch';

const Layout = () => {
    return (
        <div className="min-h-screen bg-neutral-950 text-neutral-200 font-sans selection:bg-emerald-500/30">
            <nav className="border-b border-white/10 bg-neutral-900/50 backdrop-blur-md sticky top-0 z-50">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex items-center justify-between h-16">
                        <div className="flex items-center gap-8">
                            <Link to="/" className="flex items-center gap-2 text-emerald-400 hover:text-emerald-300 transition-colors">
                                <BarChart2 className="w-6 h-6" />
                                <span className="font-bold text-lg tracking-tight">MCSR Dash</span>
                            </Link>
                            <div className="hidden md:flex items-center gap-6">
                                <Link to="/" className="text-sm font-medium text-neutral-400 hover:text-white transition-colors flex items-center gap-2">
                                    <Home className="w-4 h-4" />
                                    Home
                                </Link>
                                {/* Future links can go here */}
                            </div>
                        </div>

                        <div className="flex items-center gap-4">
                            <PlayerSearch variant="compact" />
                        </div>
                    </div>
                </div>
            </nav>

            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <Outlet />
            </main>
        </div>
    );
};

export default Layout;
