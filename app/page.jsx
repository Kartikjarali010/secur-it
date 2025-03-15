'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { motion } from 'framer-motion';
import { Sheet, SheetTrigger, SheetContent } from '@/components/ui/sheet';
import { Menu, Sun, Moon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export default function HomePage() {
  const scrollRef = useRef(null);
  const [theme, setTheme] = useState('dark');

  // Theme toggle logic
  useEffect(() => {
    // Check for saved theme preference or use system preference
    const savedTheme = localStorage.getItem('theme') || 
      (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
    setTheme(savedTheme);
    document.documentElement.classList.toggle('light-theme', savedTheme === 'light');
    document.documentElement.classList.toggle('dark-theme', savedTheme === 'dark');
  }, []);

  const toggleTheme = () => {
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
    localStorage.setItem('theme', newTheme);
    document.documentElement.classList.toggle('light-theme', newTheme === 'light');
    document.documentElement.classList.toggle('dark-theme', newTheme === 'dark');
  };

  useEffect(() => {
    const scroll = () => {
      if (scrollRef.current) {
        scrollRef.current.scrollLeft += 2; // Speed of scroll
        if (
          scrollRef.current.scrollLeft >=
          scrollRef.current.scrollWidth - scrollRef.current.clientWidth
        ) {
          scrollRef.current.scrollLeft = 0; // Reset to start when reaching the end
        }
      }
    };
    const interval = setInterval(scroll, 30); // Smoothness interval
    return () => clearInterval(interval);
  }, []);

  return (
    <div className={`min-h-screen overflow-hidden relative transition-all duration-300 ${theme === 'dark' ? 'bg-gradient-to-b from-[#0d0b1e] to-[#1e1a3b] text-white' : 'bg-gradient-to-b from-[#f0f9ff] to-[#e0f2fe] text-gray-800'}`}>
        {/* Primary Gradient Circle */}
        <motion.div
          className={`absolute top-1/2 left-1/2 w-[800px] h-[800px] opacity-35 rounded-full ${
            theme === 'dark' 
              ? 'bg-[radial-gradient(circle_at_center,#3b82f6_10%,transparent_80%)]' 
              : 'bg-[radial-gradient(circle_at_center,#127bfc_20%,transparent_80%)]'
          }`}
          initial={{ x: '-50%', y: '-50%' }}
          animate={{
            x: ['-50%', '-40%', '-50%', '-60%', '-50%'],
            y: ['-50%', '-60%', '-50%', '-40%', '-50%'],
          }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* Right Circle - Appearing from the right edge */}
        <motion.div
          className={`absolute top-1/3 right-0 w-[400px] h-[400px] opacity-35 rounded-full ${
            theme === 'dark' 
              ? 'bg-[radial-gradient(circle_at_center,#8b5cf6_15%,transparent_80%)]' 
              : 'bg-[radial-gradient(circle_at_center,#4f46e5_30%,transparent_80%)]'
          }`}
          initial={{ x: '50%', y: '0%' }}
          animate={{
            x: ['50%', '20%', '30%', '40%', '50%'],
            y: ['0%', '-10%', '5%', '10%', '0%'],
          }}
          transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* Left Circle - Appearing from the left edge */}
        <motion.div
          className={`absolute bottom-1/4 left-0 w-[300px] h-[300px] opacity-35 rounded-full ${
            theme === 'dark' 
              ? 'bg-[radial-gradient(circle_at_center,#ec4899_15%,transparent_80%)]' 
              : 'bg-[radial-gradient(circle_at_center,#db2777_35%,transparent_80%)]'
          }`}
          initial={{ x: '-50%', y: '0%' }}
          animate={{
            x: ['-50%', '-20%', '-30%', '-40%', '-50%'],
            y: ['0%', '8%', '-8%', '0%', '0%'],
          }}
          transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
        />

      {/* Theme Toggle Button */}
      <Button 
        variant="ghost" 
        className="fixed top-6 right-6 z-50 text-cyan-300 hover:text-cyan-100 dark:text-cyan-300 dark:hover:text-cyan-100 light:text-cyan-700 light:hover:text-cyan-900"
        onClick={toggleTheme}
      >
        {theme === 'dark' ? <Sun className="w-6 h-6" /> : <Moon className="w-6 h-6" />}
      </Button>

      {/* Sidebar */}
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="ghost" className={`fixed top-6 left-6 md:hidden z-50 ${theme === 'dark' ? 'text-cyan-300 hover:text-cyan-100' : 'text-cyan-700 hover:text-cyan-900'}`}>
            <Menu className="w-8 h-8" />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className={`w-72 p-8 shadow-2xl ${theme === 'dark' ? 'bg-[#1e1a3b]/95 backdrop-blur-md text-white border-r border-cyan-500/20' : 'bg-[#f0f9ff]/95 backdrop-blur-md text-gray-800 border-r border-cyan-500/20'}`}>
          <nav className="flex flex-col space-y-8">
            <h2 className="text-3xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-500">
              Risk Proctor
            </h2>
            <Link href="/" className={`text-lg font-medium transition-all duration-300 ease-in-out transform hover:scale-105 ${theme === 'dark' ? 'hover:text-cyan-300' : 'hover:text-cyan-700'}`}>
              Home
            </Link>
            <Link href="/test" className={`text-lg font-medium transition-all duration-300 ease-in-out transform hover:scale-105 ${theme === 'dark' ? 'hover:text-cyan-300' : 'hover:text-cyan-700'}`}>
              Take Test
            </Link>
          </nav>
        </SheetContent>
      </Sheet>

      {/* Hero Section */}
      <section className="relative flex flex-col items-center justify-center text-center align-center py-25 px-6  z-10">
        <motion.h1
          className="text-5xl md:text-8xl font-extrabold tracking-tight text-transparent bg-clip-text pb-6 bg-gradient-to-r from-cyan-400 via-purple-500 to-pink-500 animate-gradient"
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
        >
          Risk-Based Proctoring
        </motion.h1>
        <motion.p
          className={` text-xl md:text-2xl max-w-3xl leading-relaxed ${theme === 'dark' ? 'text-gray-300' : 'text-gray-600'}`}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.6 }}
        >
          Secure exams with cutting-edge behavioral analysis—non-intrusive, smart, and adaptive.
        </motion.p>
        <motion.div
          className="mt-10"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.5, duration: 0.5 }}
        >
          <Link href="/test">
            <Button className={`px-8 py-4 text-xl font-semibold text-white rounded-full shadow-lg transform hover:scale-110 transition-all duration-300 ${theme === 'dark' ? 'bg-gradient-to-r from-cyan-500 to-purple-600 hover:from-cyan-600 hover:to-purple-700' : 'bg-gradient-to-r from-cyan-500 to-purple-600 hover:from-cyan-600 hover:to-purple-700'}`}>
              Start Test
            </Button>
          </Link>
        </motion.div>
      </section>

      {/* Features Section */}
      <section className="py-20 px-6 relative z-10">
        <div className="max-w-6xl mx-auto text-center">
          <h2 className="text-4xl md:text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-500 mb-12">
            Core Features
          </h2>
          <div className="relative">
            {/* Sliding Container - Masking Edges for Smooth Blending */}
            <div
              ref={scrollRef}
              className="flex space-x-6 overflow-hidden relative"
              style={{
                maskImage: "linear-gradient(to right, transparent, white 10%, white 90%, transparent)",
                WebkitMaskImage: "linear-gradient(to right, transparent, white 10%, white 90%, transparent)"
              }}
            >
              {features.map((feature, index) => (
                <motion.div
                  key={index}
                  className="w-[320px] flex-shrink-0"
                  initial={{ opacity: 0, x: 50 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.2, duration: 0.5 }}
                >
                  <Card className={`h-[200px] border shadow-xl rounded-2xl transition-all duration-300 transform hover:-translate-y-2 backdrop-blur-lg ${theme === 'dark' ? 'bg-transparent border-cyan-500/50 hover:shadow-cyan-500/30 bg-white/5' : 'bg-white/80 border-cyan-300/50 hover:shadow-cyan-300/30'}`}>
                    <CardContent className="flex flex-col items-center justify-center text-center h-full p-6">
                      <h3 className={`text-xl font-semibold transition-colors duration-300 ${theme === 'dark' ? 'text-cyan-300 hover:text-cyan-100' : 'text-cyan-700 hover:text-cyan-900'}`}>
                        {feature.title}
                      </h3>
                      <p className={`mt-3 text-sm leading-relaxed ${theme === 'dark' ? 'text-gray-400' : 'text-gray-600'}`}>
                        {feature.description}
                      </p>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

const features = [
  { title: 'Behavioral Analysis', description: 'Tracks mouse, keystrokes, and activity shifts for real-time risk detection.' },
  { title: 'Dynamic Risk Scoring', description: 'Real-time risk scores that adapt to user behavior instantly.' },
  { title: 'Automated Interventions', description: 'Smart warnings and locks triggered by suspicious actions.' },
  { title: 'Seamless Experience', description: 'Maintains integrity without invasive monitoring.' },
  { title: 'Scalable & Private', description: 'Handles large exams with full privacy compliance.' },
  { title: 'Adaptive Management', description: 'Fairly responds to risks without punishing honest users.' },
];