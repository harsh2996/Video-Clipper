
import React, { useCallback, useState } from 'react';
import { UploadIcon } from './icons';

interface VideoUploadProps {
  onVideoUpload: (file: File) => void;
}

const VideoUpload: React.FC<VideoUploadProps> = ({ onVideoUpload }) => {
  const [isDragging, setIsDragging] = useState(false);

  const handleFileChange = (files: FileList | null) => {
    if (files && files.length > 0) {
      onVideoUpload(files[0]);
    }
  };

  const onDragEnter = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);
  
  const onDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);
  
  const onDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);
  
  const onDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    handleFileChange(e.dataTransfer.files);
  }, [onVideoUpload]);


  return (
    <div className="text-center p-8">
      <h2 className="text-3xl font-bold mb-2">Upload Your Anime Video</h2>
      <p className="text-gray-400 mb-8">Let AI find the best moments and create viral clips for you.</p>
      
      <div
        onDragEnter={onDragEnter}
        onDragLeave={onDragLeave}
        onDragOver={onDragOver}
        onDrop={onDrop}
        className={`relative border-2 border-dashed rounded-xl p-12 transition-colors ${
          isDragging ? 'border-purple-500 bg-gray-800' : 'border-gray-600 hover:border-purple-400'
        }`}
      >
        <input
          type="file"
          id="video-upload"
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          accept="video/mp4,video/x-matroska,video/quicktime"
          onChange={(e) => handleFileChange(e.target.files)}
        />
        <div className="flex flex-col items-center justify-center space-y-4 text-gray-400">
          <UploadIcon />
          <p className="font-semibold">
            <span className="text-purple-400">Click to upload</span> or drag and drop
          </p>
          <p className="text-sm">Supports MP4, MKV, MOV</p>
        </div>
      </div>
    </div>
  );
};

export default VideoUpload;
