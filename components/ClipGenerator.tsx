
import React, { useState } from 'react';
import { ClipStyle } from '../types';
import { generateClipIdeas } from '../services/geminiService';
import { WandIcon, VideoFileIcon } from './icons';

interface ClipGeneratorProps {
  videoFile: File | null;
  onClipsGenerated: (clips: any[]) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
}

const ClipGenerator: React.FC<ClipGeneratorProps> = ({ videoFile, onClipsGenerated, setLoading, setError }) => {
  const [styles, setStyles] = useState<ClipStyle[]>([ClipStyle.ACTION]);
  const [clipCount, setClipCount] = useState<number>(3);
  const [selectionMode, setSelectionMode] = useState<'include' | 'exclude'>('include');
  const [durationRange, setDurationRange] = useState<[number, number]>([10, 30]);

  const handleStyleToggle = (styleToToggle: ClipStyle) => {
    setStyles(prevStyles => {
      const isSelected = prevStyles.includes(styleToToggle);
      if (isSelected) {
        if (selectionMode === 'include' && prevStyles.length === 1) return prevStyles;
        return prevStyles.filter(s => s !== styleToToggle);
      } else {
        return [...prevStyles, styleToToggle];
      }
    });
  };

  const handleDurationChange = (type: 'min' | 'max', value: number) => {
    setDurationRange(prev => {
        if (type === 'min') {
            return [value, Math.max(value, prev[1])];
        } else {
            return [Math.min(value, prev[0]), value];
        }
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoFile) {
      setError('No video file found. Please upload a video first.');
      return;
    }
    if (selectionMode === 'include' && styles.length === 0) {
        setError('Please select at least one clip style to include.');
        return;
    }
    if (selectionMode === 'exclude' && styles.length === Object.values(ClipStyle).length) {
        setError('You cannot exclude all styles. Please leave at least one style to generate clips from.');
        return;
    }
    setError(null);
    setLoading(true);
    try {
      const clips = await generateClipIdeas(videoFile, styles, clipCount, selectionMode, durationRange);
      onClipsGenerated(clips);
    } catch (err: any) {
      setError(`Clip generation failed: ${err instanceof Error ? err.message : 'An unexpected error occurred.'}`);
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <h2 className="text-3xl font-bold text-center mb-2">Analyze Your Video</h2>
      <p className="text-gray-400 text-center mb-6">Let AI find the best moments. Choose your preferences below.</p>

      {videoFile && (
        <div className="bg-gray-800 p-3 rounded-lg flex items-center space-x-3 mb-6 border border-gray-700">
            <VideoFileIcon />
            <span className="font-mono text-sm text-gray-300 truncate">{videoFile.name}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-8">
        <div>
            <label className="block text-lg font-semibold text-gray-200 mb-3">
                1. Choose Generation Mode
            </label>
            <div className="flex items-center justify-center gap-1 bg-gray-800 border border-gray-600 rounded-lg p-1 max-w-xs mx-auto">
                <button type="button" onClick={() => setSelectionMode('include')} className={`w-full py-1.5 rounded-md transition-colors text-sm font-semibold ${selectionMode === 'include' ? 'bg-purple-600 text-white' : 'text-gray-300 hover:bg-gray-700'}`}>Include</button>
                <button type="button" onClick={() => setSelectionMode('exclude')} className={`w-full py-1.5 rounded-md transition-colors text-sm font-semibold ${selectionMode === 'exclude' ? 'bg-red-600 text-white' : 'text-gray-300 hover:bg-gray-700'}`}>Exclude</button>
            </div>
        </div>

        <div>
          <label className="block text-lg font-semibold text-gray-200 mb-3">
            2. {selectionMode === 'include' ? 'Choose Clip Style(s)' : 'Exclude Clip Style(s)'}
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {Object.values(ClipStyle).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => handleStyleToggle(s)}
                className={`text-center py-3 px-2 rounded-lg border-2 transition-all duration-200 ${
                  styles.includes(s) 
                    ? selectionMode === 'include' 
                        ? 'bg-purple-600 border-purple-500 text-white font-semibold shadow-lg ring-2 ring-purple-400 ring-offset-2 ring-offset-gray-900' 
                        : 'bg-red-600 border-red-500 text-white font-semibold shadow-lg ring-2 ring-red-400 ring-offset-2 ring-offset-gray-900'
                    : 'bg-gray-800 border-gray-600 hover:bg-gray-700 hover:border-gray-500'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
           <p className="text-xs text-gray-500 mt-2 text-center">
             {selectionMode === 'include'
                ? 'Select one or more styles to focus on.'
                : 'Select styles you want the AI to avoid.'
              }
           </p>
        </div>

        <div>
            <label className="block text-lg font-semibold text-gray-200 mb-3">
                3. Number of Clips
            </label>
            <div className="flex items-center justify-center gap-4 bg-gray-800 border border-gray-600 rounded-lg p-2 max-w-xs mx-auto">
                <button type="button" onClick={() => setClipCount(c => Math.max(1, c - 1))} className="px-4 py-2 rounded-md bg-gray-700 hover:bg-gray-600 font-bold text-lg transition-colors disabled:opacity-50" disabled={clipCount <= 1}>-</button>
                <span className="text-xl font-bold w-12 text-center text-white">{clipCount}</span>
                <button type="button" onClick={() => setClipCount(c => Math.min(5, c + 1))} className="px-4 py-2 rounded-md bg-gray-700 hover:bg-gray-600 font-bold text-lg transition-colors disabled:opacity-50" disabled={clipCount >= 5}>+</button>
            </div>
        </div>
        
        <div>
            <label className="block text-lg font-semibold text-gray-200 mb-3">
                4. Desired Clip Duration (seconds)
            </label>
            <div className="bg-gray-800 border border-gray-600 rounded-lg p-4 space-y-4">
                <div>
                    <div className="flex justify-between items-center text-sm mb-1">
                        <span className="text-gray-400">Min Duration</span>
                        <span className="font-mono text-white bg-gray-700 px-2 py-0.5 rounded">{durationRange[0]}s</span>
                    </div>
                    <input
                        type="range"
                        min="5"
                        max="60"
                        value={durationRange[0]}
                        onChange={(e) => handleDurationChange('min', parseInt(e.target.value))}
                        className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                    />
                </div>
                <div>
                    <div className="flex justify-between items-center text-sm mb-1">
                        <span className="text-gray-400">Max Duration</span>
                        <span className="font-mono text-white bg-gray-700 px-2 py-0.5 rounded">{durationRange[1]}s</span>
                    </div>
                    <input
                        type="range"
                        min="5"
                        max="60"
                        value={durationRange[1]}
                        onChange={(e) => handleDurationChange('max', parseInt(e.target.value))}
                        className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
                    />
                </div>
            </div>
        </div>

        <button
          type="submit"
          disabled={!videoFile}
          className="w-full flex items-center justify-center bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-bold py-3 px-4 rounded-lg transition-transform transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <WandIcon />
          <span className="ml-2">Generate Clips</span>
        </button>
      </form>
    </div>
  );
};

export default ClipGenerator;