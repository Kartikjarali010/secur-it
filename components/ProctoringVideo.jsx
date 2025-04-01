"use client";

import React, { useEffect, useRef, useState } from 'react';
import * as faceapi from 'face-api.js';

const SPOOF_DETECTION_THRESHOLD = 0.8; // More sensitive threshold (reduced from 1.5)
const SPOOF_DETECTION_WINDOW = 5000; // Reduced to 5 seconds
const MIN_SAMPLES_FOR_SPOOF = 10; // Reduced minimum samples
const MAX_CONSECUTIVE_SIMILAR_FRAMES = 8; // New constant for consecutive similar frames

export const ProctoringVideo = () => {
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [warnings, setWarnings] = useState({});
  const [borderColor, setBorderColor] = useState('transparent');
  const [isModelLoaded, setIsModelLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isMobile, setIsMobile] = useState(false);

  // For advanced stillness detection: collect landmark history
  const landmarkHistoryRef = useRef([]);
  // Cooldown to prevent continuous screenshot capture
  const screenshotCooldownRef = useRef(false);
  // For spoofing detection
  const spoofingHistoryRef = useRef([]);
  const lastFrameDataRef = useRef(null);
  const similarFrameCountRef = useRef(0);

  useEffect(() => {
    setIsMobile(window.innerWidth <= 768);
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const loadModels = async () => {
      try {
        setIsLoading(true);
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri('/models'),
          faceapi.nets.faceLandmark68Net.loadFromUri('/models'),
          faceapi.nets.faceExpressionNet.loadFromUri('/models')
        ]);
        console.log('Models loaded successfully');
        setIsModelLoaded(true);
        startVideo();
      } catch (error) {
        console.error('Error loading models:', error);
      } finally {
        setIsLoading(false);
      }
    };

    const startVideo = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.error("Error accessing webcam:", err);
      }
    };

    loadModels();

    return () => {
      if (videoRef.current && videoRef.current.srcObject) {
        const tracks = videoRef.current.srcObject.getTracks();
        tracks.forEach(track => track.stop());
      }
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    let animationFrameId;

    const processFrame = async () => {
      if (!video || !canvas || !isModelLoaded) return;

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      try {
        const detections = await faceapi.detectAllFaces(
          video,
          new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 })
        ).withFaceLandmarks();

        const ctx = canvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);

        if (detections.length > 0) {
          faceapi.draw.drawDetections(canvas, detections);
          faceapi.draw.drawFaceLandmarks(canvas, detections);
        }

        const newWarnings = checkForIssues(detections);

        if (detections.length === 1) {
          const currentLandmarks = detections[0].landmarks.positions;
          const now = performance.now();

          // Check for pixel-perfect similarity between consecutive frames
          if (lastFrameDataRef.current) {
            const deviation = calculateFrameDeviation(currentLandmarks, lastFrameDataRef.current);
            
            if (deviation < 0.1) { // Very small movement threshold
              similarFrameCountRef.current++;
              if (similarFrameCountRef.current >= MAX_CONSECUTIVE_SIMILAR_FRAMES) {
                newWarnings.spoofing = "Potential spoofing detected - Too static!";
              }
            } else {
              similarFrameCountRef.current = 0;
            }
          }
          
          lastFrameDataRef.current = currentLandmarks;

          // Store data for spoofing detection
          spoofingHistoryRef.current.push({ 
            time: now, 
            landmarks: currentLandmarks,
            // Add movement metrics
            totalMovement: calculateTotalMovement(currentLandmarks)
          });

          // Clean up old entries
          const spoofWindow = now - SPOOF_DETECTION_WINDOW;
          spoofingHistoryRef.current = spoofingHistoryRef.current.filter(entry => entry.time > spoofWindow);

          // Enhanced spoofing detection
          if (spoofingHistoryRef.current.length >= MIN_SAMPLES_FOR_SPOOF) {
            const avgDeviation = calculateFaceStillness(spoofingHistoryRef.current);
            const movementPattern = analyzeMovementPattern(spoofingHistoryRef.current);

            if (avgDeviation < SPOOF_DETECTION_THRESHOLD || movementPattern.isArtificial) {
              newWarnings.spoofing = "Potential spoofing detected - Unnatural movement pattern!";
            }
          }
        } else {
          lastFrameDataRef.current = null;
          similarFrameCountRef.current = 0;
          spoofingHistoryRef.current = [];
        }

        setWarnings(newWarnings);
        setBorderColor(Object.keys(newWarnings).length > 0 ? 'red' : 'green');

        // When new warnings occur, initiate screenshot request using the video frame
        if (Object.keys(newWarnings).length > 0 && !screenshotCooldownRef.current) {
          screenshotCooldownRef.current = true;
          takeScreenshot();
          setTimeout(() => { screenshotCooldownRef.current = false; }, 5000);
        }
      } catch (err) {
        console.error("Detection error:", err);
      }

      animationFrameId = requestAnimationFrame(processFrame);
    };

    if (video && isModelLoaded) {
      video.addEventListener('play', () => {
        animationFrameId = requestAnimationFrame(processFrame);
      });
    }

    return () => {
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
    };
  }, [isModelLoaded]);

  const checkForIssues = (detections) => {
    const newWarnings = {};
    if (detections.length > 1) newWarnings.multipleFaces = "Multiple faces detected!";
    if (detections.length === 0) newWarnings.noFace = "No face detected!";

    if (detections.length === 1) {
      const landmarks = detections[0].landmarks;
      const jawLine = landmarks.getJawOutline();
      const nose = landmarks.getNose();
      const leftEye = landmarks.getLeftEye();
      const rightEye = landmarks.getRightEye();

      // Check head pose
      const headPose = calculateHeadPose(jawLine, nose);
      if (Math.abs(headPose.yaw) > 25 || Math.abs(headPose.pitch) > 20) {
        newWarnings.lookingAway = "Head position indicates looking away!";
      }

      // Check if eyes are closed
      if (checkEyesClosed(leftEye, rightEye)) {
        newWarnings.eyesClosed = "Eyes closed or looking down!";
      }

      // Check eye gaze direction
      if (isLookingAway(leftEye, rightEye)) {
        newWarnings.eyeGaze = "Eyes looking away from screen!";
      }

      // Combined analysis for more accurate detection
      if (Object.keys(newWarnings).includes('lookingAway') && 
          Object.keys(newWarnings).includes('eyeGaze')) {
        newWarnings.attention = "Student not focusing on screen!";
      }
    }
    return newWarnings;
  };

  const calculateHeadPose = (jawLine, nose) => {
    const jawCenter = getPointsCenter(jawLine);
    const noseTop = nose[0];
    const noseBottom = nose[3];
    const noseTip = nose[2];
    const jawWidth = distance(jawLine[0], jawLine[10]);
    const noseOffset = noseTip.x - jawCenter.x;

    // Increased sensitivity by adjusting multipliers
    const YAW_SENSITIVITY = 150; // Increased from 110 for more sensitive yaw detection
    const PITCH_SENSITIVITY = 100; // Increased from 80 for more sensitive pitch detection
    const PITCH_THRESHOLD = 0.85; // Adjusted from 0.8 for stricter neutral position

    // Add exponential factor for more dramatic response to slight movements
    const yawExponent = 1.2;
    const yaw = Math.sign(noseOffset) * Math.pow(Math.abs(noseOffset / (jawWidth / 2)), yawExponent) * YAW_SENSITIVITY;

    // Enhanced pitch calculation with stricter thresholds
    const normalizedNoseHeight = (noseBottom.y - noseTop.y) / distance(noseTop, noseBottom);
    const pitch = ((normalizedNoseHeight - PITCH_THRESHOLD) * PITCH_SENSITIVITY);

    // Clamp values to prevent extreme outputs
    return {
        yaw: Math.max(-70, Math.min(70, yaw)),
        pitch: Math.max(-60, Math.min(60, pitch))
    };
  };

  const checkEyesClosed = (leftEye, rightEye) => {
    const leftEAR = getEyeAspectRatio(leftEye);
    const rightEAR = getEyeAspectRatio(rightEye);
    return (leftEAR + rightEAR) / 2 < 0.2;
  };

  const getEyeAspectRatio = (eye) => {
    const height1 = distance(eye[1], eye[5]);
    const height2 = distance(eye[2], eye[4]);
    const width = distance(eye[0], eye[3]);
    return (height1 + height2) / (2.0 * width);
  };

  const distance = (p1, p2) =>
    Math.sqrt(Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2));

  const getPointsCenter = (points) => {
    const total = points.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }), { x: 0, y: 0 });
    return { x: total.x / points.length, y: total.y / points.length };
  };

  const calculateEyeGaze = (eye) => {
    // Get iris center (average of all eye points)
    const irisCenter = getPointsCenter(eye);
    // Get eye corners
    const leftCorner = eye[0];
    const rightCorner = eye[3];
    
    // Calculate relative position of iris center between corners
    const eyeWidth = distance(leftCorner, rightCorner);
    const relativePosition = (irisCenter.x - leftCorner.x) / eyeWidth;
    
    return {
      horizontal: relativePosition,
      vertical: irisCenter.y
    };
  };

  const isLookingAway = (leftEye, rightEye) => {
    const leftGaze = calculateEyeGaze(leftEye);
    const rightGaze = calculateEyeGaze(rightEye);
    
    // Threshold values for gaze detection
    const HORIZONTAL_THRESHOLD = 0.35; // How far left/right before triggering
    const CENTER_RANGE = 0.5; // Expected center position
    
    // Average gaze position of both eyes
    const avgHorizontal = (leftGaze.horizontal + rightGaze.horizontal) / 2;
    
    // Check if looking too far left or right
    const lookingTooLeft = avgHorizontal < CENTER_RANGE - HORIZONTAL_THRESHOLD;
    const lookingTooRight = avgHorizontal > CENTER_RANGE + HORIZONTAL_THRESHOLD;
    
    return lookingTooLeft || lookingTooRight;
  };

  const calculateFaceStillness = (history) => {
    if (history.length < 2) return 0;

    let totalDeviation = 0;
    const referenceLandmarks = history[0].landmarks;

    // Compare each frame against the first frame
    for (let i = 1; i < history.length; i++) {
      let frameDeviation = 0;
      const currentLandmarks = history[i].landmarks;

      // Calculate deviation for each landmark point
      for (let j = 0; j < referenceLandmarks.length; j++) {
        frameDeviation += distance(
          referenceLandmarks[j],
          currentLandmarks[j]
        );
      }

      totalDeviation += frameDeviation / referenceLandmarks.length;
    }

    // Return average deviation across all frames
    return totalDeviation / (history.length - 1);
  };

  const calculateFrameDeviation = (current, previous) => {
    let totalDeviation = 0;
    for (let i = 0; i < current.length; i++) {
      totalDeviation += distance(current[i], previous[i]);
    }
    return totalDeviation / current.length;
  };

  const calculateTotalMovement = (landmarks) => {
    let totalMovement = 0;
    for (let i = 1; i < landmarks.length; i++) {
      totalMovement += distance(landmarks[i], landmarks[i-1]);
    }
    return totalMovement;
  };

  const analyzeMovementPattern = (history) => {
    if (history.length < 2) return { isArtificial: false };

    const movements = history.map(entry => entry.totalMovement);
    const movementDiffs = [];
    
    // Calculate differences between consecutive movements
    for (let i = 1; i < movements.length; i++) {
      movementDiffs.push(Math.abs(movements[i] - movements[i-1]));
    }

    // Check for unnaturally consistent movement
    const avgDiff = movementDiffs.reduce((a, b) => a + b, 0) / movementDiffs.length;
    const consistencyScore = movementDiffs.filter(diff => diff < 0.1).length / movementDiffs.length;

    return {
      isArtificial: consistencyScore > 0.85 || avgDiff < 0.05
    };
  };

  return (
    <div
      ref={containerRef}
      style={{
        position: 'fixed',
        bottom: isMobile ? '10px' : '60px',
        right: isMobile ? '10px' : '20px',
        border: `${isMobile ? '2px' : '4px'} solid ${borderColor}`,
        borderRadius: '10px',
        overflow: 'hidden',
        zIndex: 9999,
        background: '#000',
        width: 'min(320px, 90vw)',
        height: 'auto',
        maxWidth: '100%'
      }}
    >
      {isLoading && (
        <div
          style={{
            color: 'white',
            padding: '10px',
            textAlign: 'center',
            fontSize: 'clamp(12px, 3vw, 16px)'
          }}
        >
          Loading face detection models...
        </div>
      )}
      <video
        ref={videoRef}
        width="100%"
        height="auto"
        autoPlay
        muted
        playsInline
        style={{
          transform: 'scaleX(-1)',
          aspectRatio: '4/3',
          objectFit: 'cover'
        }}
        onError={(e) => console.error('Video error:', e)}
      />
      <canvas
        ref={canvasRef}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none'
        }}
      />
      {Object.keys(warnings).length > 0 && (
        <div
          style={{
            position: 'absolute',
            top: '5px',
            left: '5px',
            backgroundColor: 'rgba(255,0,0,0.7)',
            color: 'white',
            padding: '4px 6px',
            borderRadius: '4px',
            fontSize: 'clamp(10px, 2.5vw, 12px)',
            maxWidth: '95%',
            lineHeight: 1.2
          }}
        >
          {Object.values(warnings).join(' | ')}
        </div>
      )}
    </div>
  );
};

export default ProctoringVideo;