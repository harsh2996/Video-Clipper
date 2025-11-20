
import React, { useState, useEffect } from 'react';
import VideoUpload from './components/VideoUpload';
import ClipGenerator from './components/ClipGenerator';
import ClipResults, { ClipCard } from './components/ClipResults';
import AudioTranscriber from './components/AudioTranscriber';
import { Clip, AppView } from './types';
import { HeaderIcon, VideoIcon, MicIcon, BookmarkIcon, TrashIcon, StartAgainIcon } from './components/icons';

const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<AppView>(AppView.VIDEO_UPLOAD);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [generatedClips, setGeneratedClips] = useState<Clip[]>([]);
  const [savedClips, setSavedClips] = useState<Clip[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const storedClips = localStorage.getItem('savedAnimeClips');
      if (storedClips) {
        setSavedClips(JSON.parse(storedClips));
      }
    } catch (e) {
      console.error("Failed to parse saved clips from local storage.", e);
      localStorage.removeItem('savedAnimeClips');
    }
  }, []);

  const handleVideoUpload = (file: File) => {
    setVideoFile(file);
    setCurrentView(AppView.CLIP_GENERATOR);
    setError(null);
  };

  const handleClipsGenerated = (clips: Clip[]) => {
    setGeneratedClips(clips);
    setCurrentView(AppView.CLIP_RESULTS);
    setIsLoading(false);
  };
  
  const handleSaveClips = () => {
    try {
        const updatedClips = [...savedClips, ...generatedClips];
        setSavedClips(updatedClips);
        localStorage.setItem('savedAnimeClips', JSON.stringify(updatedClips));
        alert(`${generatedClips.length} clip(s) have been saved!`);
    } catch (e) {
        console.error("Failed to save clips:", e);
        setError("Could not save clips to your browser's storage.");
    }
  };

  const handleClearSavedClips = () => {
    if (window.confirm("Are you sure you want to delete all saved clips? This cannot be undone.")) {
      setSavedClips([]);
      localStorage.removeItem('savedAnimeClips');
      setCurrentView(AppView.VIDEO_UPLOAD);
    }
  };

  const handleStartAgain = () => {
    setVideoFile(null);
    setGeneratedClips([]);
    setCurrentView(AppView.VIDEO_UPLOAD);
    setError(null);
  };
  
  const handleBackToGenerator = () => {
    setCurrentView(AppView.CLIP_GENERATOR);
  };

  const renderContent = () => {
    switch (currentView) {
      case AppView.VIDEO_UPLOAD:
        return <VideoUpload onVideoUpload={handleVideoUpload} />;
      case AppView.CLIP_GENERATOR:
        return (
          <ClipGenerator
            videoFile={videoFile}
            onClipsGenerated={handleClipsGenerated}
            setLoading={setIsLoading}
            setError={setError}
          />
        );
      case AppView.CLIP_RESULTS:
        return <ClipResults clips={generatedClips} videoFile={videoFile} onBack={handleBackToGenerator} onStartAgain={handleStartAgain} onSaveClips={handleSaveClips} />;
      case AppView.AUDIO_TRANSCRIBER:
        return <AudioTranscriber />;
      case AppView.SAVED_CLIPS:
        return (
          <div>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8">
              <div>
                <h2 className="text-3xl font-bold">Your Saved Clips</h2>
                <p className="text-gray-400 mt-1">Clips from your previous sessions. Previews are disabled.</p>
              </div>
              <button
                onClick={handleClearSavedClips}
                className="flex items-center justify-center gap-2 mt-4 sm:mt-0 bg-red-600 hover:bg-red-700 text-white font-medium py-2 px-4 rounded-lg transition-colors"
              >
                <TrashIcon />
                <span>Clear All Clips</span>
              </button>
            </div>
            {savedClips.length > 0 ? (
                <div className="grid md:grid-cols-2 gap-6">
                    {savedClips.map((clip, index) => (
                        <ClipCard key={index} clip={clip} videoFile={null} />
                    ))}
                </div>
            ) : (
                <div className="text-center p-8 border-2 border-dashed border-gray-700 rounded-xl">
                    <h3 className="text-xl font-semibold">No Saved Clips Found</h3>
                    <p className="text-gray-400 mt-2 mb-4">Generate some clips and save them to see them here.</p>
                     <button
                        onClick={handleStartAgain}
                        className="flex items-center justify-center gap-2 mx-auto bg-purple-600 hover:bg-purple-700 text-white font-bold py-2 px-4 rounded-lg transition-colors"
                    >
                        <StartAgainIcon />
                        <span>Upload a Video</span>
                    </button>
                </div>
            )}
          </div>
        );
      default:
        return <VideoUpload onVideoUpload={handleVideoUpload} />;
    }
  };

  return (
    <div className="bg-gray-900 min-h-screen text-white flex flex-col items-center p-4 selection:bg-purple-500 selection:text-white">
      <div className="w-full max-w-4xl mx-auto">
        <header className="flex flex-col sm:flex-row justify-between items-center py-6 border-b border-gray-700">
          <div className="flex items-center space-x-3 mb-4 sm:mb-0">
            <HeaderIcon />
            <h1 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-purple-400 to-pink-500 text-transparent bg-clip-text">
              Anime Clip AI
            </h1>
          </div>
          <nav className="flex items-center space-x-2 bg-gray-800 p-1 rounded-lg">
            <button
              onClick={() => handleStartAgain()}
              className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                [AppView.VIDEO_UPLOAD, AppView.CLIP_GENERATOR, AppView.CLIP_RESULTS].includes(currentView)
                  ? 'bg-purple-600 text-white'
                  : 'text-gray-300 hover:bg-gray-700'
              } flex items-center space-x-2`}
            >
              <VideoIcon />
              <span>Video Clipper</span>
            </button>
            {savedClips.length > 0 && (
                <button
                onClick={() => setCurrentView(AppView.SAVED_CLIPS)}
                className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                    currentView === AppView.SAVED_CLIPS
                    ? 'bg-purple-600 text-white'
                    : 'text-gray-300 hover:bg-gray-700'
                } flex items-center space-x-2`}
                >
                <BookmarkIcon />
                <span>Saved Clips</span>
                </button>
            )}
            <button
              onClick={() => setCurrentView(AppView.AUDIO_TRANSCRIBER)}
              className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                currentView === AppView.AUDIO_TRANSCRIBER
                  ? 'bg-purple-600 text-white'
                  : 'text-gray-300 hover:bg-gray-700'
              } flex items-center space-x-2`}
            >
              <MicIcon />
              <span>Transcriber</span>
            </button>
          </nav>
        </header>

        <main className="mt-8">
            {isLoading ? (
                <div className="flex flex-col items-center justify-center h-64">
                    <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-purple-500"></div>
                    <p className="mt-4 text-lg text-gray-300">AI is analyzing... please wait.</p>
                </div>
            ) : error ? (
                <div className="bg-red-900 border border-red-700 text-red-200 px-4 py-3 rounded-lg" role="alert">
                    <strong className="font-bold">Error:</strong>
                    <span className="block sm:inline ml-2">{error}</span>
                </div>
            ) : (
                renderContent()
            )}
        </main>
      </div>
    </div>
  );
};

export default App;
