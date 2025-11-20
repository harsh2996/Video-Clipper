
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Clip } from '../types';
import { DownloadIcon, BackIcon, StartAgainIcon, PlayIcon, BookmarkIcon, VideoIcon, PauseIcon, PlayIconSmall, VolumeFullIcon, VolumeMuteIcon, LoadingIcon } from './icons';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile } from '@ffmpeg/util';

interface ClipResultsProps {
  clips: Clip[];
  videoFile: File | null;
  onBack: () => void;
  onStartAgain: () => void;
  onSaveClips: () => void;
}

const timeToSeconds = (time: string): number => {
  const parts = time.split(':').map(Number);
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  return 0; // Fallback for invalid format
};


export const ClipCard: React.FC<{
  clip: Clip;
  videoFile: File | null;
  thumbnailUrl?: string;
  isGeneratingThumbnail?: boolean;
}> = ({ clip, videoFile, thumbnailUrl, isGeneratingThumbnail }) => {
  // Removed persistent ffmpegRef to avoid memory leaks with multiple cards
  const [isPreviewing, setIsPreviewing] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(true);
  const [progress, setProgress] = useState(0);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgressMessage, setDownloadProgressMessage] = useState('');
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [showControls, setShowControls] = useState(true);
  const inactivityTimer = useRef<number | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const wasPlayingRef = useRef(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  
  const startTime = useMemo(() => timeToSeconds(clip.startTime), [clip.startTime]);
  const endTime = useMemo(() => timeToSeconds(clip.endTime), [clip.endTime]);

  const duration = useMemo(() => {
    return Math.max(0, Math.round(endTime - startTime));
  }, [startTime, endTime]);

  const videoUrl = useMemo(() => {
    if (videoFile) {
      return URL.createObjectURL(videoFile);
    }
    return null;
  }, [videoFile]);
  
  const previewVideoUrl = useMemo(() => {
    if (videoUrl) {
        return `${videoUrl}#t=${startTime},${endTime}`;
    }
    return null;
  }, [videoUrl, startTime, endTime]);


  useEffect(() => {
    // Cleanup object URL on unmount to prevent memory leaks
    return () => {
      if (videoUrl) {
        URL.revokeObjectURL(videoUrl);
      }
       if (inactivityTimer.current) {
        clearTimeout(inactivityTimer.current);
      }
    };
  }, [videoUrl]);
  
    useEffect(() => {
    // This effect handles the end of a scrubbing action, which can happen
    // anywhere on the page, not just over the seek bar.
    const handleScrubEnd = () => {
      if (isScrubbing) {
        if (videoRef.current && wasPlayingRef.current) {
          videoRef.current.play();
        }
        setIsScrubbing(false);
      }
    };

    window.addEventListener('mouseup', handleScrubEnd);
    return () => {
      window.removeEventListener('mouseup', handleScrubEnd);
    };
  }, [isScrubbing]);
  
    useEffect(() => {
        if (videoRef.current) {
            videoRef.current.playbackRate = playbackRate;
        }
    }, [playbackRate]);

  const handleDownload = async () => {
      if (!videoFile || !(videoFile instanceof File) || videoFile.size === 0) {
          setDownloadError("Video file unavailable.");
          setTimeout(() => setDownloadError(null), 5000);
          return;
      }
      
      const safeTitle = clip.title.replace(/[^a-zA-Z0-9\s-]/g, '').trim().replace(/\s+/g, '_');
      const fileName = window.prompt("Enter a name for your clip:", safeTitle) || safeTitle;
      if (!fileName) return;

      setIsDownloading(true);
      setDownloadError(null);
      setDownloadProgress(0);
      setDownloadProgressMessage('(1/4) Initializing...');

      // Create a dedicated FFmpeg instance for this download operation
      // This ensures clean state and avoids memory buildup from unused instances
      const ffmpeg = new FFmpeg();

      try {
          ffmpeg.on('progress', ({ progress }) => {
              const percentage = Math.round(progress * 100);
              const cleanPercentage = Math.max(0, Math.min(100, percentage));
              setDownloadProgress(cleanPercentage);
          });

          // Use single-threaded version to prevent worker/CORS issues in sandboxed environments.
          const baseURL = "https://cdn.jsdelivr.net/npm/@ffmpeg/core-st@0.12.6/dist/umd";
          setDownloadProgressMessage('(1/4) Loading tools...');
          await ffmpeg.load({
              coreURL: `${baseURL}/ffmpeg-core.js`,
              wasmURL: `${baseURL}/ffmpeg-core.wasm`,
          });
          
          setDownloadProgressMessage('(2/4) Preparing video...');
          await ffmpeg.writeFile('input.mp4', await fetchFile(videoFile));
          
          setDownloadProgressMessage('(3/4) Encoding clip...');
          // Re-encode video to ensure precise cutting at timestamps
          // Using ultrafast preset for speed
          await ffmpeg.exec([
              '-i', 'input.mp4', 
              '-ss', clip.startTime, 
              '-to', clip.endTime, 
              '-c:v', 'libx264', 
              '-preset', 'ultrafast',
              '-c:a', 'aac', 
              'output.mp4'
          ]);
          
          setDownloadProgress(100);
          setDownloadProgressMessage('(4/4) Finalizing file...');
          const data = await ffmpeg.readFile('output.mp4');
          
          const url = URL.createObjectURL(new Blob([(data as Uint8Array).buffer], { type: 'video/mp4' }));
          const a = document.createElement('a');
          a.href = url;
          a.download = `${fileName}.mp4`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          
          setDownloadProgressMessage('Success! Download starting...');
          setTimeout(() => {
              setIsDownloading(false);
              setDownloadProgressMessage('');
              setDownloadProgress(0);
          }, 3000);

      } catch (err: any) {
          console.error("Error processing video:", err);
          let errorMessage = "Processing failed. Please try again.";
          if (err?.message?.includes("out of memory")) {
              errorMessage = "Error: Browser ran out of memory.";
          }
          setDownloadError(errorMessage);
          setDownloadProgressMessage(`Error: ${errorMessage}`);
          
          setTimeout(() => {
              setIsDownloading(false);
              setDownloadError(null);
              setDownloadProgressMessage('');
              setDownloadProgress(0);
          }, 7000);
      } finally {
          // Always terminate the instance to free memory
          try {
              ffmpeg.terminate();
          } catch (e) {
              console.error("Failed to terminate ffmpeg", e);
          }
      }
  };

  const handlePreviewClick = () => {
    if (videoFile) {
      setIsPreviewing(true);
    }
  };

  const resetInactivityTimer = () => {
    if (inactivityTimer.current) {
      clearTimeout(inactivityTimer.current);
    }
    if (videoRef.current && !videoRef.current.paused) {
      inactivityTimer.current = window.setTimeout(() => {
        setShowControls(false);
      }, 2500);
    }
  };

  const handleActivity = () => {
    setShowControls(true);
    resetInactivityTimer();
  };

  const handleMouseLeave = () => {
    if (videoRef.current && !videoRef.current.paused) {
      setShowControls(false);
    }
  };


  const handlePlayPause = () => {
    if (videoRef.current?.paused) {
      videoRef.current.play();
    } else {
      videoRef.current?.pause();
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVolume = parseFloat(e.target.value);
    if (videoRef.current) {
      videoRef.current.volume = newVolume;
      videoRef.current.muted = newVolume === 0;
    }
  };

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !videoRef.current.muted;
    }
  };
  
  const handlePlaybackRateChange = () => {
    const rates = [0.5, 1, 1.5, 2];
    const currentIndex = rates.indexOf(playbackRate);
    const nextIndex = (currentIndex + 1) % rates.length;
    setPlaybackRate(rates[nextIndex]);
  };

  const handleTimeUpdate = () => {
    if (!videoRef.current || isScrubbing) return;

    const { currentTime } = videoRef.current;
    
    // This is the crucial fix for looping the video segment.
    if (currentTime >= endTime) {
      videoRef.current.currentTime = startTime;
      return;
    }

    const clipProgress = ((currentTime - startTime) / duration) * 100;
    setProgress(clipProgress > 100 ? 100 : clipProgress < 0 ? 0 : clipProgress);
  };

  const handleProgressChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (videoRef.current) {
      const newProgress = parseFloat(e.target.value);
      const newTime = startTime + (duration * newProgress) / 100;
      videoRef.current.currentTime = newTime;
      setProgress(newProgress);
    }
  };

  const handleScrubStart = () => {
    if (videoRef.current) {
        wasPlayingRef.current = !videoRef.current.paused;
        if (wasPlayingRef.current) {
            videoRef.current.pause();
        }
        setIsScrubbing(true);
    }
  };
  
  return (
    <div className="bg-gray-800 rounded-xl overflow-hidden border border-gray-700 transform transition-all hover:shadow-purple-500/20 hover:shadow-lg hover:-translate-y-1 flex flex-col">
      <div className="aspect-video bg-black relative">
        {isPreviewing && videoFile ? (
          <div 
            className="relative w-full h-full"
            onMouseEnter={handleActivity}
            onMouseMove={handleActivity}
            onMouseLeave={handleMouseLeave}
          >
            <video
              ref={videoRef}
              src={previewVideoUrl || ''}
              onPlay={() => {
                setIsPlaying(true);
                resetInactivityTimer();
              }}
              onPause={() => {
                setIsPlaying(false);
                if (inactivityTimer.current) {
                  clearTimeout(inactivityTimer.current);
                }
                setShowControls(true);
              }}
              onTimeUpdate={handleTimeUpdate}
              onVolumeChange={(e) => {
                const video = e.target as HTMLVideoElement;
                setVolume(video.volume);
                setIsMuted(video.muted);
              }}
              onClick={handlePlayPause}
              className="w-full h-full cursor-pointer object-contain"
              autoPlay
              muted
            >
              Your browser does not support the video tag.
            </video>
            <div 
              className={`absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/70 to-transparent transition-opacity duration-300 flex flex-col gap-2 text-white ${showControls ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
              onClick={(e) => e.stopPropagation()}
            >
                <input
                    type="range"
                    min="0"
                    max="100"
                    step="0.1"
                    value={progress}
                    onChange={handleProgressChange}
                    onMouseDown={handleScrubStart}
                    className="w-full h-1.5 bg-white/20 rounded-lg appearance-none cursor-pointer accent-purple-500"
                    aria-label="Seek video"
                />
                <div className="flex items-center gap-3">
                    <button onClick={handlePlayPause} className="p-1 transition-transform hover:scale-110" aria-label={isPlaying ? "Pause" : "Play"}>
                        {isPlaying ? <PauseIcon /> : <PlayIconSmall />}
                    </button>
                    <div className="flex items-center gap-2 flex-grow">
                        <button 
                            onClick={toggleMute} 
                            className="p-1 transition-transform hover:scale-110"
                            aria-label={isMuted || volume === 0 ? "Unmute" : "Mute"}
                            title={isMuted || volume === 0 ? "Unmute" : "Mute"}
                        >
                            {isMuted || volume === 0 ? <VolumeMuteIcon /> : <VolumeFullIcon />}
                        </button>
                        <input
                            type="range"
                            min="0"
                            max="1"
                            step="0.05"
                            value={isMuted ? 0 : volume}
                            onChange={handleVolumeChange}
                            className="w-full h-1.5 bg-white/20 rounded-lg appearance-none cursor-pointer accent-purple-500"
                            aria-label="Volume control"
                        />
                    </div>
                    <button 
                        onClick={handlePlaybackRateChange} 
                        className="text-xs font-mono w-12 text-center bg-white/10 hover:bg-white/20 rounded px-2 py-1 transition-colors flex-shrink-0"
                        title={`Change playback speed (current: ${playbackRate}x)`}
                        aria-label={`Change playback speed. Current speed: ${playbackRate}x`}
                    >
                        {playbackRate.toFixed(1)}x
                    </button>
                </div>
            </div>
          </div>
        ) : (
          <div onClick={videoFile ? handlePreviewClick : undefined} className={`w-full h-full flex items-center justify-center group bg-gray-900 ${videoFile ? 'cursor-pointer' : 'cursor-default'}`}>
            {thumbnailUrl ? (
              <video
                src={thumbnailUrl}
                autoPlay
                loop
                muted
                playsInline
                className="w-full h-full object-cover transition-opacity duration-500 opacity-100"
              />
            ) : isGeneratingThumbnail ? (
              <div className="text-center text-gray-400 flex flex-col items-center">
                <LoadingIcon />
                <p className="mt-2 text-sm font-semibold">Generating Preview</p>
              </div>
            ) : videoFile ? (
              <>
                <div className="absolute inset-0 bg-black opacity-40 group-hover:opacity-20 transition-opacity"></div>
                <PlayIcon />
                <span className="absolute bottom-2 right-2 text-xs font-semibold bg-black/50 text-white px-2 py-1 rounded">
                  Click to Preview
                </span>
              </>
            ) : (
                <div className="text-center text-gray-400 flex flex-col items-center">
                    <VideoIcon />
                    <p className="mt-2 text-sm font-semibold">Preview Unavailable</p>
                    <p className="text-xs text-gray-500">Original video not stored</p>
                </div>
            )}
          </div>
        )}
      </div>
      <div className="p-5 flex flex-col flex-grow">
        <div className="flex justify-between items-start">
          <h3 className="text-lg font-bold text-white mb-1">{clip.title}</h3>
          <div className="bg-purple-500/20 text-purple-300 text-xs font-mono px-2 py-1 rounded flex-shrink-0">
            {clip.startTime} - {clip.endTime} ({duration}s)
          </div>
        </div>
        <p className="text-gray-400 text-sm mb-4 flex-grow">{clip.description}</p>
      </div>
      <div className="bg-gray-800/50 px-5 py-4 border-t border-gray-700">
        <div className="flex justify-end items-center">
            <button 
                onClick={handleDownload} 
                disabled={isDownloading || !videoFile}
                className="flex items-center justify-center w-full sm:w-auto space-x-2 text-sm text-white font-bold px-4 py-2 rounded-lg transition-all bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 shadow-lg hover:shadow-purple-500/30 disabled:from-gray-700 disabled:to-gray-700 disabled:cursor-not-allowed disabled:shadow-none"
            >
                {isDownloading ? <LoadingIcon /> : <DownloadIcon />}
                <span>{isDownloading ? 'Processing...' : 'Download Video'}</span>
            </button>
        </div>
        {isDownloading && (
            <div className="mt-3">
                <div className="flex justify-between items-center mb-1 text-xs">
                    <span className={`font-medium ${downloadError ? 'text-red-400' : 'text-gray-300'}`}>{downloadProgressMessage}</span>
                    {!downloadError && <span className="text-white font-mono">{downloadProgress}%</span>}
                </div>
                <div className="w-full bg-gray-900 rounded-full h-2 overflow-hidden">
                    <div
                        className={`h-2 rounded-full transition-all duration-300 ease-out ${downloadError ? 'bg-red-500' : 'bg-gradient-to-r from-purple-500 to-pink-500'}`}
                        style={{ width: `${downloadProgress}%` }}
                    />
                </div>
            </div>
        )}
      </div>
    </div>
  );
};


const ClipResults: React.FC<ClipResultsProps> = ({ clips, videoFile, onBack, onStartAgain, onSaveClips }) => {
  const ffmpegRef = useRef(new FFmpeg());
  const [thumbnailUrls, setThumbnailUrls] = useState<Record<string, string>>({});
  const [isGeneratingThumbnails, setIsGeneratingThumbnails] = useState(false);

  useEffect(() => {
    const generateAllThumbnails = async () => {
      if (!videoFile || clips.length === 0 || Object.keys(thumbnailUrls).length > 0) return;

      setIsGeneratingThumbnails(true);
      const ffmpeg = ffmpegRef.current;
      
      try {
        if (!ffmpeg.loaded) {
          // Use single-threaded version to prevent worker/CORS issues in sandboxed environments.
          const baseURL = "https://cdn.jsdelivr.net/npm/@ffmpeg/core-st@0.12.6/dist/umd";
          await ffmpeg.load({
              coreURL: `${baseURL}/ffmpeg-core.js`,
              wasmURL: `${baseURL}/ffmpeg-core.wasm`,
          });
        }

        await ffmpeg.writeFile('input.mp4', await fetchFile(videoFile));

        for (const [index, clip] of clips.entries()) {
          const clipId = `${clip.startTime}-${clip.endTime}`;
          if (thumbnailUrls[clipId]) continue;

          const startTime = timeToSeconds(clip.startTime);
          const endTime = timeToSeconds(clip.endTime);
          const duration = endTime - startTime;
          const thumbDuration = Math.min(2, duration);
          const thumbStartTime = startTime + (duration / 2) - (thumbDuration / 2);

          const outputFilename = `thumb_${index}.mp4`;
          await ffmpeg.exec([
            '-i', 'input.mp4',
            '-ss', `${thumbStartTime}`,
            '-t', `${thumbDuration}`,
            '-an',
            '-c:v', 'libx264',
            '-preset', 'ultrafast',
            '-vf', 'scale=480:-2',
            '-movflags', '+faststart',
            outputFilename,
          ]);
          
          const data = await ffmpeg.readFile(outputFilename);
          const url = URL.createObjectURL(new Blob([(data as Uint8Array).buffer], { type: 'video/mp4' }));

          setThumbnailUrls(prev => ({ ...prev, [clipId]: url }));
          await ffmpeg.deleteFile(outputFilename);
        }

      } catch (error) {
        console.error("Thumbnail generation failed:", error);
      } finally {
        setIsGeneratingThumbnails(false);
      }
    };

    generateAllThumbnails();

    return () => {
      Object.values(thumbnailUrls).forEach(URL.revokeObjectURL);
    };
  }, [videoFile, clips]);

  return (
    <div>
      <h2 className="text-3xl font-bold text-center mb-2">Generated Clips</h2>
      <p className="text-gray-400 text-center mb-8">Here are the best moments identified by AI. Ready to go viral!</p>
      
      <div className="grid md:grid-cols-2 gap-6">
        {clips.map((clip, index) => {
          const clipId = `${clip.startTime}-${clip.endTime}`;
          return (
            <ClipCard
              key={index}
              clip={clip}
              videoFile={videoFile}
              thumbnailUrl={thumbnailUrls[clipId]}
              isGeneratingThumbnail={isGeneratingThumbnails && !thumbnailUrls[clipId]}
            />
          );
        })}
      </div>

       <div className="mt-8 flex flex-col sm:flex-row justify-center items-center gap-4">
        <button
          onClick={onBack}
          className="flex items-center justify-center gap-2 w-full sm:w-auto bg-gray-700 hover:bg-gray-600 text-white font-medium py-2 px-4 rounded-lg transition-colors"
        >
          <BackIcon />
          <span>Generate Again</span>
        </button>
        <button
          onClick={onSaveClips}
          className="flex items-center justify-center gap-2 w-full sm:w-auto bg-teal-600 hover:bg-teal-700 text-white font-medium py-2 px-4 rounded-lg transition-colors"
        >
            <BookmarkIcon />
            <span>Save Clips</span>
        </button>
        <button
          onClick={onStartAgain}
          className="flex items-center justify-center gap-2 w-full sm:w-auto bg-purple-600 hover:bg-purple-700 text-white font-bold py-2 px-4 rounded-lg transition-colors"
        >
          <StartAgainIcon />
          <span>Upload New Video</span>
        </button>
      </div>
    </div>
  );
};

export default ClipResults;
