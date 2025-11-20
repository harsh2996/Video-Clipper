
import React, { useState, useRef } from 'react';
import { transcribeAudio } from '../services/geminiService';
import { MicIcon, StopIcon, CopyIcon, LoadingIcon } from './icons';

const AudioTranscriber: React.FC = () => {
    const [isRecording, setIsRecording] = useState(false);
    const [transcription, setTranscription] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);

    const handleStartRecording = async () => {
        setTranscription('');
        setError(null);
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaRecorderRef.current = new MediaRecorder(stream);
            mediaRecorderRef.current.ondataavailable = (event) => {
                audioChunksRef.current.push(event.data);
            };
            mediaRecorderRef.current.onstop = handleStopRecording;
            audioChunksRef.current = [];
            mediaRecorderRef.current.start();
            setIsRecording(true);
        } catch (err) {
            console.error("Error accessing microphone:", err);
            setError("Could not access microphone. Please check permissions.");
        }
    };

    const handleStopRecording = async () => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            // Stop all tracks on the stream to release the microphone
            mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
            setIsRecording(false);
            setIsLoading(true);

            const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
            // For Gemini, we might need a specific format, but let's assume it can handle webm for now.
            // Create a File object from Blob to pass to the service
            const audioFile = new File([audioBlob], "recording.webm", { type: "audio/webm" });

            try {
                const result = await transcribeAudio(audioFile);
                setTranscription(result);
            } catch (err: any) {
                setError(err.message || 'Failed to transcribe audio.');
            } finally {
                setIsLoading(false);
                audioChunksRef.current = [];
            }
        }
    };
    
    const toggleRecording = () => {
        if(isRecording) {
            handleStopRecording();
        } else {
            handleStartRecording();
        }
    }

    const copyToClipboard = () => {
        navigator.clipboard.writeText(transcription);
        alert('Transcription copied to clipboard!');
    };

    return (
        <div className="max-w-2xl mx-auto text-center">
            <h2 className="text-3xl font-bold mb-2">Audio Transcriber</h2>
            <p className="text-gray-400 mb-8">Record audio from your microphone and get an instant transcription.</p>
            
            <div className="flex justify-center items-center mb-6">
                <button
                    onClick={toggleRecording}
                    className={`relative flex items-center justify-center w-24 h-24 rounded-full transition-all duration-300 ${
                        isRecording ? 'bg-red-600 hover:bg-red-700' : 'bg-purple-600 hover:bg-purple-700'
                    } text-white shadow-lg transform hover:scale-110`}
                >
                    {isRecording && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>}
                    {isRecording ? <StopIcon /> : <MicIcon />}
                </button>
            </div>
            
            {error && <p className="text-red-400 mb-4">{error}</p>}
            
            <div className="w-full bg-gray-800 border border-gray-700 rounded-lg p-4 min-h-[150px] text-left relative">
                {isLoading ? (
                    <div className="flex items-center justify-center h-full">
                        <LoadingIcon />
                        <span className="ml-2 text-gray-400">Transcribing...</span>
                    </div>
                ) : (
                    <>
                        <p className="text-gray-300 whitespace-pre-wrap">{transcription || 'Your transcription will appear here...'}</p>
                        {transcription && (
                            <button onClick={copyToClipboard} className="absolute top-3 right-3 p-2 rounded-lg bg-gray-700 hover:bg-gray-600 text-gray-300 hover:text-white transition-colors">
                                <CopyIcon />
                            </button>
                        )}
                    </>
                )}
            </div>
        </div>
    );
};

export default AudioTranscriber;
