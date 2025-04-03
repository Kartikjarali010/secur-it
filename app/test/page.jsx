"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Toaster as SonnerToaster, toast } from "sonner";
import { AlertCircle, Clock, ArrowRight, ArrowLeft, Shield, ExternalLink, MonitorCheck, Maximize2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { 
  Accordion, 
  AccordionContent, 
  AccordionItem, 
  AccordionTrigger 
} from "@/components/ui/accordion";
import { isVirtualMachine } from "./vm";
import { Sun, Moon } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { questions } from "./questions";
import { ProctoringVideo } from "../../components/ProctoringVideo";

export default function TestPage() {
  const router = useRouter();
  
  // Test configuration
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [timeRemaining, setTimeRemaining] = useState(60 * 15); // 15 minutes total test time
  const [questionTimeRemaining, setQuestionTimeRemaining] = useState(0); // Individual question timer
  const [riskLevel, setRiskLevel] = useState(0);
  const [riskHistory, setRiskHistory] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [tabSwitchLocked, setTabSwitchLocked] = useState(false);
  const [testStarted, setTestStarted] = useState(false);
  const [windowSizeValid, setWindowSizeValid] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [originalWindowSize, setOriginalWindowSize] = useState({ width: 0, height: 0 });
  const [screenSize, setScreenSize] = useState({ width: 0, height: 0 });
  const [vmDetected, setVmDetected] = useState(null);

  // For requiring the student code
  const [studentCode, setStudentCode] = useState("");
  const [isStudentCodeValid, setIsStudentCodeValid] = useState(false);

  // Add this state for the alert dialog
  const [showExitDialog, setShowExitDialog] = useState(false);
  const [showTabSwitchWarning, setShowTabSwitchWarning] = useState(false);
  const [exitReason, setExitReason] = useState("");
  const [theme, setTheme] = useState('light');
  
  // New states for video proctoring
  const [videoProctoringEnabled, setVideoProctoringEnabled] = useState(false);
  const [videoProctoringAvailable, setVideoProctoringAvailable] = useState(false);
  const [activeStream, setActiveStream] = useState(null);
    
  // Refs for monitoring and timers
  const lastActiveTime = useRef(Date.now());
  const keyPressTimestamps = useRef([]);
  const mouseMovementTimestamps = useRef([]);
  const timerIntervalRef = useRef(null);
  const questionTimerIntervalRef = useRef(null);

  
  // Add this useEffect to initialize theme from localStorage on component mount
  useEffect(() => {
    // Check if user has a saved theme preference
    const savedTheme = localStorage.getItem('theme') || 
                       (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    
    setTheme(savedTheme);
    
    // Apply saved theme
    if (savedTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, []);



useEffect(() => {
  async function stopAllTracks() {
    if (activeStream) {
      activeStream.getTracks().forEach(track => {
        track.stop();
        track.enabled = false;
      });
      setActiveStream(null);
    }
  }

  async function checkVideoProctoring() {
    // First, stop any existing streams
    await stopAllTracks();

    if (!videoProctoringEnabled) {
      setVideoProctoringAvailable(false);
      return;
    }

    if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const hasVideo = devices.some(device => device.kind === 'videoinput');
        setVideoProctoringAvailable(hasVideo);

        if (hasVideo && videoProctoringEnabled) {
          const stream = await navigator.mediaDevices.getUserMedia({ 
            video: { 
              width: { ideal: 640 },
              height: { ideal: 480 }
            } 
          });
          setActiveStream(stream);
        }
      } catch (error) {
        console.error('Error accessing camera:', error);
        setVideoProctoringAvailable(false);
      }
    }
  }

  checkVideoProctoring();

  // Cleanup function
  return () => {
    stopAllTracks();
  };
}, [videoProctoringEnabled]);

useEffect(() => {
  return () => {
    // Cleanup when component unmounts
    if (activeStream) {
      activeStream.getTracks().forEach(track => {
        track.stop();
        track.enabled = false;
      });
    }
  };
}, []);

  // For the VM detection toast
  useEffect(() => {
    isVirtualMachine().then(result => {
      setVmDetected(result);
      if (result) {
        toast.error("Virtual machine Detected !", {
          description: "Test cannot be taken on a Mobile phone ! Recommended to use Laptop / Desktop PC",
        });
      } else {
        toast.success("Environment Check Passed !", {
          description: "No virtual machine detected. You may proceed with the test.",
        });
      }
    });
  }, []);

  // Format time
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  // Format timestamp for risk events
  const formatTimestamp = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  // Get screen size on initial load
  useEffect(() => {
    setScreenSize({
      width: window.screen.width,
      height: window.screen.height
    });
    checkFullScreenStatus();
    window.addEventListener("resize", checkFullScreenStatus);
    return () => {
      window.removeEventListener("resize", checkFullScreenStatus);
    };
  }, []);

  // Check if window is in fullscreen or close to it
  const checkFullScreenStatus = () => {
    const isWindowFullSize = 
      window.innerWidth >= window.screen.width * 0.95 &&
      window.innerHeight >= window.screen.height * 0.95;
    setIsFullScreen(isWindowFullSize);
    setWindowSizeValid(isWindowFullSize);
  };

  // Request fullscreen
  const requestFullScreen = () => {
    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen()
        .then(() => {
          setIsFullScreen(true);
          setWindowSizeValid(true);
        })
        .catch((err) => {
          console.error("Error attempting to enable fullscreen:", err);
          toast.error("Fullscreen Error", {
            description: "Unable to enter fullscreen mode. Please maximize your browser window.",
          });
        });
    } else if (document.documentElement.webkitRequestFullscreen) {
      document.documentElement.webkitRequestFullscreen();
      setIsFullScreen(true);
      setWindowSizeValid(true);
    } else {
      toast.error("Fullscreen Not Supported", {
        description: "Please maximize your browser window manually.",
      });
    }
  };
  const handleVideoProctoringToggle = async () => {
    if (videoProctoringEnabled) {
      // If turning off, make sure to stop the camera
      if (activeStream) {
        activeStream.getTracks().forEach(track => {
          track.stop();
          track.enabled = false;
        });
        setActiveStream(null);
      }
    }
    setVideoProctoringEnabled(!videoProctoringEnabled);
  };
  
 

  // Validate Student Code
  const validateStudentCode = () => {
    // Accept any 6-digit code
    const regex = /^\d{6}$/;
    if (regex.test(studentCode)) {
      setIsStudentCodeValid(true);
      toast.success("Student code accepted! You may now start the test.");
    } else {
      toast.error("Please enter a valid 6-digit student code.");
    }
  };

  // Start the test (only if code is valid, window size is valid, and video proctoring is available if enabled)
  const startTest = () => {
    if (!windowSizeValid) {
      toast.error("Window Size Error", {
        description: "Please use fullscreen mode before starting the test.",
      });
      return;
    }
    if (!isStudentCodeValid) {
      toast.error("Student Code Error", {
        description: "Please enter a valid 6-digit code before starting.",
      });
      return;
    }
    // If video proctoring is enabled, ensure a video input is available.
    if (videoProctoringEnabled && !videoProctoringAvailable) {
      toast.error("Video Proctoring Unavailable", {
        description: "A camera was not detected. Please connect a camera or disable video proctoring.",
      });
      return;
    }
    setTestStarted(true);
    setOriginalWindowSize({
      width: window.innerWidth,
      height: window.innerHeight
    });
    
    // Start main timer
    timerIntervalRef.current = setInterval(() => {
      setTimeRemaining(prev => {
        if (prev <= 0) {
          clearInterval(timerIntervalRef.current);
          handleSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  // Reset and start the per-question timer whenever currentQuestionIndex changes
  useEffect(() => {
    if (!testStarted) return;

    // Clear any existing question timer
    if (questionTimerIntervalRef.current) clearInterval(questionTimerIntervalRef.current);
    // Set new time based on current question's time limit
    const currentTimeLimit = questions[currentQuestionIndex].timeLimit;
    setQuestionTimeRemaining(currentTimeLimit);
    questionTimerIntervalRef.current = setInterval(() => {
      setQuestionTimeRemaining(prev => {
        if (prev <= 1) {
          // Auto-advance or submit on timer expiry
          if (currentQuestionIndex < questions.length - 1) {
            setCurrentQuestionIndex(prevIndex => prevIndex + 1);
          } else {
            handleSubmit();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(questionTimerIntervalRef.current);
  }, [currentQuestionIndex, testStarted]);

  // Navigation handlers
  const handleNextQuestion = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
    }
  };

  const handlePrevQuestion = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(prev => prev - 1);
    }
  };

  // Handle answer change
  const handleAnswerChange = (value) => {
    setAnswers({
      ...answers,
      [questions[currentQuestionIndex].id]: value,
    });
  };

  // Handle submit
  const handleSubmit = () => {
    setIsSubmitting(true);
    if (riskLevel >= 70) {
      toast.error("High Risk Detected", {
        description: "Your submission has a high risk of rejection due to suspicious activity.",
      });
    }
    
    // Clear the question timer
    if (questionTimerIntervalRef.current) clearInterval(questionTimerIntervalRef.current);
    
    setTimeout(() => {
      // Clear the main timer 
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      sessionStorage.setItem("testAnswers", JSON.stringify(answers));
      sessionStorage.setItem("testRiskLevel", riskLevel.toString());
      sessionStorage.setItem("testRiskHistory", JSON.stringify(riskHistory));
      router.push("/result");
    }, 1000);
  };

  // Risk detection: recent toast tracking
  const [recentToasts, setRecentToasts] = useState({});

  const addRiskEvent = (eventType, baseSeverity) => {
    const newEvent = {
      type: eventType,
      severity: baseSeverity,
      timestamp: Date.now(),
      formattedTime: formatTimestamp(Date.now())
    };
    setRiskHistory(prev => [...prev, newEvent]);
    
    // Update risk level
    setRiskLevel(prevRiskLevel => Math.min(100, prevRiskLevel + baseSeverity / 5));
    
    if (baseSeverity >= 5) {
      const now = Date.now();
      const lastToastTime = recentToasts[eventType] || 0;
      if (now - lastToastTime > 3000) {
        toast.warning("Suspicious Activity Detected", {
          description: `${eventType} detected at ${formatTimestamp(now)}. Risk +${baseSeverity/5}%.`,
          id: eventType,
        });
        setRecentToasts(prev => ({
          ...prev,
          [eventType]: now
        }));
      }
    }
  };

  // Window size enforcement detection
  useEffect(() => {
    const checkWindowSize = () => {
      if (!testStarted) {
        checkFullScreenStatus();
      } else if (originalWindowSize.width > 0 && originalWindowSize.height > 0) {
        const widthReduction = originalWindowSize.width - window.innerWidth;
        const heightReduction = originalWindowSize.height - window.innerHeight;
        const significantReduction = 
          widthReduction > originalWindowSize.width * 0.05 || 
          heightReduction > originalWindowSize.height * 0.05;
        
        if (significantReduction && windowSizeValid) {
          setWindowSizeValid(false);
          addRiskEvent("Window Size Reduction", 15);
          // Show dialog instead of immediately submitting
          setExitReason("Window size was reduced");
          setShowExitDialog(true);
        } else if (!significantReduction && !windowSizeValid) {
          setWindowSizeValid(true);
        }
      }
    };
    checkWindowSize();
    window.addEventListener("resize", checkWindowSize);
    return () => window.removeEventListener("resize", checkWindowSize);
  }, [testStarted, originalWindowSize, windowSizeValid]);

  // Monitoring suspicious activities
  useEffect(() => {
    if (!testStarted) return;

    // Prevent copy/paste with keyboard
    const preventCopyPaste = (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'c' || e.key === 'v')) {
        e.preventDefault();
        addRiskEvent("Copy/Paste Attempt", 15);
      }
    };
    
    // Prevent copy/paste via events
    const preventCopy = (e) => {
      e.preventDefault();
      addRiskEvent("Copy Attempt", 15);
    };
    
    const preventPaste = (e) => {
      e.preventDefault();
      addRiskEvent("Paste Attempt", 15);
    };

    // Monitor tab switching
    const handleVisibilityChange = () => {
      if (document.hidden) {
        setTabSwitchCount(prev => {
          const newCount = prev + 1;
          
          if (newCount === 2) {
            setShowTabSwitchWarning(true);
            setExitReason("You've switched tabs twice. Please avoid doing it again.");
          }

          if (newCount >= 3 && !tabSwitchLocked) {
            setTabSwitchLocked(true);
            toast.error("Tab Switching has limit of 3!", {
              description: "You've switched tabs too many times. You need to quit the exam!",
              duration: 3000,
              position: "top-center",
            });
            setShowExitDialog(true);
            setExitReason("You've switched tabs too many times. Please quit the exam.");
          }
          return newCount;
        });
        addRiskEvent("Tab Switching", 150);
      }
    };

    // Monitor window resize to prevent split screen
    const handleResize = () => {
      addRiskEvent("Window Resize", 20);
    };

    // Block screen recording API
    if (navigator.mediaDevices) {
      navigator.mediaDevices.getDisplayMedia = async () => {
        addRiskEvent("Screen Recording Attempt", 25);
        throw new Error("Screen recording is not allowed during the test");
      };
    }

    // Monitor keyboard typing speed and screenshot attempts
    const handleKeyDown = (e) => {
      const now = Date.now();
      keyPressTimestamps.current.push(now);
      if (
        (e.key === 'PrintScreen') || 
        (e.altKey && e.key === 'PrintScreen') ||
        (e.metaKey && e.shiftKey && e.key === 's') || 
        (e.metaKey && e.shiftKey && (e.key === '3' || e.key === '4'))
      ) {
        e.preventDefault();
        addRiskEvent("Screenshot Attempt", 20);
      }
      if (keyPressTimestamps.current.length > 15) {
        keyPressTimestamps.current.shift();
      }
      if (keyPressTimestamps.current.length >= 5) {
        const timeSpan = keyPressTimestamps.current[keyPressTimestamps.current.length - 1] - 
                         keyPressTimestamps.current[keyPressTimestamps.current.length - 5];
        if (timeSpan <=350) {
          addRiskEvent("Fast Typing", 5);
        }
      }
      preventCopyPaste(e);
    };

    const handleMouseMove = (e) => {
      const now = Date.now();
      const lastMovement = mouseMovementTimestamps.current.at(-1); // last recorded movement
    
      if (lastMovement) {
        const timeDiff = now - lastMovement.time; 
        const distance = Math.sqrt(
          Math.pow(e.clientX - lastMovement.x, 2) + Math.pow(e.clientY - lastMovement.y, 2)
        );
    
        // speed (pixels per millisecond)
        const speed = distance / (timeDiff || 1); 
    
        const SPEED_THRESHOLD = 12; 
        const DISTANCE_THRESHOLD = 1400; 
    
        if (speed > SPEED_THRESHOLD || distance > DISTANCE_THRESHOLD) {
          addRiskEvent("Extremely Fast Cursor Movement", 10);
        }
      }
    
      mouseMovementTimestamps.current.push({
        time: now,
        x: e.clientX,
        y: e.clientY
      });
    
      if (mouseMovementTimestamps.current.length > 40) {
        mouseMovementTimestamps.current.shift();
      }
    };
    
    // Prevent right-click context menu
    const preventRightClick = (e) => {
      e.preventDefault();
      addRiskEvent("Right-Click Attempt", 5);
      return false;
    };

    // Add event listeners
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("resize", handleResize);
    document.addEventListener("copy", preventCopy);
    document.addEventListener("paste", preventPaste);
    document.addEventListener("contextmenu", preventRightClick);
    document.addEventListener("fullscreenchange", () => {
      if (!document.fullscreenElement) {
        setIsFullScreen(false);
        setWindowSizeValid(false);
        addRiskEvent("Exited Fullscreen", 15);
        setExitReason("Exited fullscreen mode");
        setShowExitDialog(true);
      } else {
        setIsFullScreen(true);
        setWindowSizeValid(true);
      }
    });
    if (tabSwitchLocked) {
      window.addEventListener("blur", (e) => {
        e.preventDefault();
        toast.error("Tab switching is locked", {
          description: "You cannot switch tabs anymore due to suspicious activity.",
        });
      });
    }

    return () => {
      if (questionTimerIntervalRef.current) clearInterval(questionTimerIntervalRef.current);
      if (!testStarted && timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("copy", preventCopy);
      document.removeEventListener("paste", preventPaste);
      document.removeEventListener("contextmenu", preventRightClick);
      document.removeEventListener("fullscreenchange", () => {});
      window.removeEventListener("blur", () => {});
    };
  }, [testStarted]);

  // Render current question
  const currentQuestion = questions[currentQuestionIndex];

  return (
    <div className={`min-h-screen ${theme === 'light' ? 'bg-gradient-to-b from-slate-100 to-gray-200' : 'bg-gradient-to-b from-gray-900 to-gray-800'} flex flex-col items-center justify-center p-4`}>
      <div className="w-full max-w-2xl mt-12">
        {/* Welcome screen with test rules when test hasn't started */}
        {!testStarted ? (
          <Card className={`shadow-lg border ${theme === 'light' ? 'border-gray-300 bg-white text-gray-800' : 'border-gray-600 bg-gray-800 bg-opacity-90 text-white'} mb-6`}>
            <CardHeader className={`${theme === 'light' ? 'bg-white border-b border-gray-200' : 'bg-gray-800 border-b border-gray-600 bg-opacity-95'}`}>
              <CardTitle className={`text-xl ${theme === 'light' ? 'text-blue-600' : 'text-blue-300'} flex items-center justify-between`}>
                <div className="flex items-center">
                  <Shield className={`mr-2 ${theme === 'light' ? 'text-blue-500' : 'text-blue-400'}`} size={20} />
                  Test Rules & Guidelines
                </div>
                
              </CardTitle>
            </CardHeader>
            
            <CardContent className="p-6">
              {/* Student Code Input Section */}
              <div className="mb-5">
                <label 
                  htmlFor="studentCode" 
                  className={`block mb-2 font-semibold ${theme === 'light' ? 'text-gray-700' : 'text-gray-200'}`}
                >
                  Enter your 6-digit Student Code:
                </label>
                <div className="flex gap-2 items-center">
                  <input
                    id="studentCode"
                    type="text"
                    value={studentCode}
                    onChange={(e) => setStudentCode(e.target.value)}
                    placeholder="e.g. 123456"
                    className={`
                      block w-full px-3 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 
                      ${theme === 'light' 
                        ? 'bg-gray-100 border border-gray-300 text-gray-800' 
                        : 'bg-gray-700 border border-gray-600 text-white'}
                    `}
                  />
                  <Button
                    onClick={validateStudentCode}
                    className={`text-sm ${theme === 'light' ? "bg-blue-500 hover:bg-blue-600" : "bg-blue-600 hover:bg-blue-700"} text-white px-4 py-2`}
                  >
                    Verify Code
                  </Button>
                </div>
                {isStudentCodeValid && (
                  <p className={`mt-2 text-sm font-semibold ${theme === 'light' ? 'text-green-600' : 'text-green-400'}`}>
                    Student code verified! You can now start the test.
                  </p>
                )}
              </div>

              {/* Video Proctoring Toggle */}
              <div className="mb-5">
                <label className={`block mb-2 font-semibold ${theme === 'light' ? 'text-gray-700' : 'text-gray-200'}`}>
                  Video Proctoring:
                </label>
                <div className="flex gap-2 items-center">
                
                <Button
                  onClick={handleVideoProctoringToggle}
                  className={`text-sm ${theme === 'light' ? "bg-blue-500 hover:bg-blue-600" : "bg-blue-600 hover:bg-blue-700"} text-white px-4 py-2`}
                >
                  {videoProctoringEnabled ? "Disable Video Proctoring" : "Enable Video Proctoring"}
                </Button>
                  {videoProctoringEnabled && !videoProctoringAvailable && (
                    <span className="text-red-600 text-sm">
                      Video proctoring is not available on this device.
                    </span>
                  )}
                </div>
              </div>

              <Alert className={`mb-4 ${theme === 'light' ? 'bg-blue-50 border-blue-100 text-blue-800' : 'bg-blue-900 border-blue-800 text-blue-100'}`}>
                <Clock className={`mr-2 ${theme === 'light' ? 'text-blue-500' : 'text-blue-400'}`} />
                <AlertTitle>Time Limit</AlertTitle>
                <AlertDescription>
                  You have 30 minutes to complete this test. Each question has an individual time limit shown in the question header. The timer will start when you click "Start Test."
                </AlertDescription>
              </Alert>
              
              <Alert className={`mb-4 ${theme === 'light' ? 'bg-amber-50 border-amber-100 text-amber-800' : 'bg-yellow-900 border-yellow-800 text-yellow-100'}`}>
                <AlertCircle className={`mr-2 ${theme === 'light' ? 'text-amber-500' : 'text-yellow-400'}`} />
                <AlertTitle>Suspicious Activity Monitoring</AlertTitle>
                <AlertDescription>
                  <p className="mb-2">The following activities will be detected as suspicious:</p>
                  <ul className="list-disc pl-5 space-y-1">
                    <li>Tab switching (limited to 3 times)</li>
                    <li>Copy/paste attempts</li>
                    <li>Screenshot attempts</li>
                    <li>Unnatural typing patterns</li>
                    <li>Window resizing or minimizing (will automatically submit your test)</li>
                    <li>Right-clicking</li>
                    <li>Active video Proctoring .Supspecious gestures are captured for further proofs !</li>
                  </ul>
                </AlertDescription>
              </Alert>
              
              <Alert className={`mb-4 ${theme === 'light' ? 'bg-red-50 border-red-100 text-red-800' : 'bg-red-900 border-red-800 text-red-100'}`}>
                <AlertCircle className={`mr-2 ${theme === 'light' ? 'text-red-500' : 'text-red-400'}`} />
                <AlertTitle>Risk Level</AlertTitle>
                <AlertDescription>
                  Suspicious activities will increase your risk level. If your risk level is too high, your submission might be flagged or rejected.
                </AlertDescription>
              </Alert>
              
              <Alert className={`mb-4 ${theme === 'light' ? 'bg-gray-50 border-gray-200 text-gray-700' : 'bg-gray-700 border-gray-600 text-gray-100'}`}>
                <MonitorCheck className={`h-4 w-4 ${theme === 'light' ? 'text-blue-500' : 'text-blue-400'}`} />
                <AlertTitle>Window Size Requirements</AlertTitle>
                <AlertDescription>
                  <p className="mb-2">The test must be taken in full-screen mode. Reducing window size after starting will automatically submit your test.</p>
                  <p className=" text-1.5xl font-bold text-red-600">"Keep your screen size unchanged – resizing will automatically submit the test!"</p>
                  {!windowSizeValid && (
                    <div className={`mt-2 p-2 rounded-md border ${theme === 'light' ? 'bg-gray-100 border-gray-300' : 'bg-gray-800 border-gray-600'}`}>
                      <p className={`text-sm mb-2 ${theme === 'light' ? 'text-amber-700' : 'text-yellow-300'}`}>Your window is currently not in full-screen mode.</p>
                      <Button
                        onClick={requestFullScreen}
                        className={`flex items-center ${theme === 'light' ? 'bg-blue-500 hover:bg-blue-600' : 'bg-blue-600 hover:bg-blue-700'} text-white text-sm px-3 py-1`}
                      >
                        <Maximize2 size={14} className="mr-1" /> Enter Fullscreen Mode
                      </Button>
                    </div>
                  )}
                </AlertDescription>
              </Alert>
            </CardContent>

            <CardFooter className={`flex justify-center ${theme === 'light' ? 'bg-white border-t border-gray-200' : 'bg-gray-800 border-t border-gray-600'} p-4`}>
            <Button 
                onClick={startTest}
                className={`text-white px-8 py-6 text-lg transform transition-transform hover:scale-105 ${theme === 'light' ? 'bg-green-500 hover:bg-green-600' : 'bg-green-600 hover:bg-green-700'}`}
                disabled={
                  !windowSizeValid || 
                  vmDetected || 
                  !videoProctoringEnabled || // Add this condition
                  (videoProctoringEnabled && !videoProctoringAvailable)
                }
              >
                {(windowSizeValid && vmDetected === false && videoProctoringEnabled && videoProctoringAvailable)
                  ? "Start Test" 
                  : !videoProctoringEnabled
                    ? "Enable Video Proctoring to Start Test"
                    : "Enable full screen to Start Test"}
              </Button>
            </CardFooter>
          </Card>
        ) : (
          <>
            {/* Risk Progress Bar & Suspicious Activity Accordion */}
            <div className={`mb-6 p-3 rounded-lg border shadow-md ${theme === 'light' ? 'bg-white border-gray-300' : 'bg-gray-900 border-gray-700'}`}>
              <div className="flex justify-between items-center mb-1">
                <div className="flex items-center">
                  <Shield className={`mr-2 ${theme === 'light' ? 'text-blue-500' : 'text-blue-400'}`} size={18} />
                  <span className={`text-sm font-medium ${theme === 'light' ? 'text-gray-700' : 'text-white'}`}>Risk Level</span>
                </div>
                <span className={`text-sm font-medium ${
                  riskLevel >= 70 ? (theme === 'light' ? "text-red-600" : "text-red-400") : 
                  riskLevel >= 50 ? (theme === 'light' ? "text-orange-500" : "text-orange-400") : 
                  riskLevel >= 30 ? (theme === 'light' ? "text-amber-500" : "text-yellow-400") : 
                  (theme === 'light' ? "text-blue-500" : "text-blue-400")
                }`}>
                  {Math.round(riskLevel)}%
                </span>
              </div>
              <Progress 
                value={riskLevel} 
                className="h-2" 
                style={{
                  "--progress-value": `${riskLevel}%`,
                  "--progress-color": 
                    riskLevel >= 70 ? (theme === 'light' ? "rgb(220, 38, 38)" : "rgb(239, 68, 68)") : 
                    riskLevel >= 50 ? "rgb(249, 115, 22)" : 
                    riskLevel >= 30 ? (theme === 'light' ? "rgb(234, 179, 8)" : "rgb(234, 179, 8)") : 
                    (theme === 'light' ? "rgb(59, 130, 246)" : "rgb(59, 130, 246)")
                }}
              />
              
              {riskHistory.length > 0 && (
                <Accordion type="single" collapsible className="mt-3">
                  <AccordionItem value="suspicious-activities" className={theme === 'light' ? "border-gray-300" : "border-gray-700"}>
                    <AccordionTrigger className={`text-sm ${theme === 'light' ? "text-gray-600 hover:text-gray-900" : "text-gray-300 hover:text-white"} py-2`}>
                      <div className="flex items-center">
                        <AlertCircle className={`mr-2 ${theme === 'light' ? "text-amber-500" : "text-yellow-400"}`} size={14} />
                        Suspicious Activities ({riskHistory.length})
                      </div>
                    </AccordionTrigger>
                    <AccordionContent>
                      <div className="max-h-40 overflow-y-auto text-xs">
                        <table className="w-full">
                          <thead className={theme === 'light' ? "bg-gray-100" : "bg-gray-800"}>
                            <tr>
                              <th className={`px-2 py-1 text-left ${theme === 'light' ? "text-gray-600" : "text-gray-400"}`}>Time</th>
                              <th className={`px-2 py-1 text-left ${theme === 'light' ? "text-gray-600" : "text-gray-400"}`}>Activity</th>
                              <th className={`px-2 py-1 text-right ${theme === 'light' ? "text-gray-600" : "text-gray-400"}`}>Risk Impact</th>
                            </tr>
                          </thead>
                          <tbody>
                            {riskHistory.map((event, index) => (
                              <tr key={index} className={`border-t ${theme === 'light' ? "border-gray-200" : "border-gray-700"}`}>
                                <td className={`px-2 py-1 ${theme === 'light' ? "text-gray-600" : "text-gray-300"}`}>{event.formattedTime}</td>
                                <td className={`px-2 py-1 ${theme === 'light' ? "text-gray-600" : "text-gray-300"}`}>{event.type}</td>
                                <td className={`px-2 py-1 text-right ${
                                  event.severity >= 15 ? (theme === 'light' ? "text-red-600" : "text-red-400") : 
                                  event.severity >= 10 ? (theme === 'light' ? "text-orange-500" : "text-orange-400") : 
                                  (theme === 'light' ? "text-amber-500" : "text-yellow-400")
                                }`}>
                                  +{(event.severity / 5).toFixed(1)}%
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              )}
            </div>

            {/* Tab Switching Warning */}
            {tabSwitchCount > 0 && (
              <Alert className={`mb-4 ${theme === 'light' ? "bg-amber-50 border-amber-100 text-amber-800" : "bg-yellow-900 border-yellow-800 text-yellow-100"}`}>
                <AlertCircle className={`h-4 w-4 ${theme === 'light' ? "text-amber-500" : "text-yellow-400"}`} />
                <AlertDescription className="flex items-center justify-between">
                  <span>Tab switches: {tabSwitchCount}/3</span>
                  {tabSwitchCount >= 3 && <span className={theme === 'light' ? "text-red-600 font-semibold" : "text-red-300 font-semibold"}>LOCKED</span>}
                </AlertDescription>
              </Alert>
            )}

            {/* Window Size Warning */}
            {!windowSizeValid && (
              <Alert className={`mb-4 ${theme === 'light' ? "bg-red-50 border-red-100 text-red-800" : "bg-red-900 border-red-800 text-red-100"}`}>
                <AlertCircle className={`h-4 w-4 ${theme === 'light' ? "text-red-500" : "text-red-400"}`} />
                <AlertDescription className="flex items-center justify-between">
                  <span>Window size reduced - Submitting test automatically</span>
                </AlertDescription>
              </Alert>
            )}
            {!videoProctoringEnabled && (
            <Alert className={`mt-4 ${theme === 'light' ? 'bg-red-50 border-red-100 text-red-800' : 'bg-red-900 border-red-800 text-red-100'}`}>
              <AlertCircle className={`h-4 w-4 ${theme === 'light' ? 'text-red-500' : 'text-red-400'}`} />
              <AlertTitle>Video Proctoring Required</AlertTitle>
              <AlertDescription>
                You must enable video proctoring to take this test. Please enable it using the toggle above.
              </AlertDescription>
            </Alert>
          )}

            {/* Header with Timers */}
            <div className={`flex justify-between items-center mb-4 ${theme === 'light' ? "bg-white bg-opacity-90" : "bg-gray-700 bg-opacity-70"} backdrop-filter backdrop-blur-sm rounded-lg p-4 shadow-md border ${theme === 'light' ? "border-gray-300" : "border-gray-600"}`}>
              <div className="flex flex-col md:flex-row md:items-center space-y-2 md:space-y-0 md:space-x-4">
                {/* Main Test Timer */}
                <div className="flex items-center">
                  <Clock className={`mr-2 ${theme === 'light' ? "text-blue-500" : "text-blue-400"}`} size={24} />
                  <div>
                    <span className={`text-xs ${theme === 'light' ? "text-gray-500" : "text-gray-300"}`}>Test Time:</span>
                    <span className={`font-mono text-lg font-semibold ${theme === 'light' ? "text-gray-800" : "text-white"} ml-1`}>{formatTime(timeRemaining)}</span>
                  </div>
                </div>
                {/* Question Timer */}
                <div className="flex items-center">
                  <Clock className={`mr-2 ${theme === 'light' ? "text-amber-500" : "text-yellow-400"}`} size={24} />
                  <div>
                    <span className={`text-xs ${theme === 'light' ? "text-gray-500" : "text-gray-300"}`}>Question Time:</span>
                    <span className={`font-mono text-lg font-semibold ml-1 ${
                      questionTimeRemaining <= 10 ? (theme === 'light' ? "text-red-600" : "text-red-400") + " animate-pulse" :
                      questionTimeRemaining <= 30 ? (theme === 'light' ? "text-amber-500" : "text-yellow-400") :
                      (theme === 'light' ? "text-gray-800" : "text-white")
                    }`}>{formatTime(questionTimeRemaining)}</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center">
                <span className={`${theme === 'light' ? "text-gray-600" : "text-gray-300"} mr-2`}>Question:</span>
                <span className={`text-sm md:text-base font-semibold ${theme === 'light' ? "text-gray-800" : "text-white"}`}>{currentQuestionIndex + 1} / {questions.length}</span>
              </div>
            </div>

            {/* Question Card */}
            <Card className={`shadow-lg border ${theme === 'light' ? "border-gray-300 bg-white text-gray-800" : "border-gray-600 bg-gray-800 bg-opacity-90 text-white"} mb-6`}>
              <CardHeader className={`${theme === 'light' ? "bg-white border-b border-gray-200" : "bg-gray-800 border-b border-gray-600 bg-opacity-95"}`}>
                <CardTitle className={`text-lg md:text-xl ${theme === 'light' ? "text-blue-600" : "text-blue-300"}`}>
                  {currentQuestion.text}
                  <div className={`text-sm ${theme === 'light' ? "text-gray-500" : "text-gray-400"} mt-1`}>
                    Time Limit: {Math.floor(currentQuestion.timeLimit / 60)} min {currentQuestion.timeLimit % 60 > 0 ? `${currentQuestion.timeLimit % 60} sec` : ''}
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                {currentQuestion.type === "multiple-choice" ? (
                  <div className="space-y-3">
                    {currentQuestion.options.map((option, index) => (
                      <div 
                        key={index}
                        className={`p-3 rounded-lg border ${
                          answers[currentQuestion.id] === option
                            ? theme === 'light' 
                              ? "bg-blue-100 border-blue-300"
                              : "bg-blue-900 border-blue-600"
                            : theme === 'light'
                              ? "bg-gray-100 border-gray-200 hover:bg-gray-200"
                              : "bg-gray-700 border-gray-600 hover:bg-gray-600"
                        } cursor-pointer transition-colors`}
                        onClick={() => handleAnswerChange(option)}
                      >
                        <label className="flex items-start cursor-pointer">
                          <input
                            type="radio"
                            className="mt-1 mr-3"
                            checked={answers[currentQuestion.id] === option}
                            onChange={() => handleAnswerChange(option)}
                          />
                          <span>{option}</span>
                        </label>
                      </div>
                    ))}
                  </div>
                ) : (
                  <textarea
                    className={`w-full h-32 p-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none ${
                      theme === 'light' 
                        ? "bg-gray-100 border border-gray-200 text-gray-800" 
                        : "bg-gray-700 border border-gray-600 text-white"
                    }`}
                    placeholder="Type your answer here..."
                    value={answers[currentQuestion.id] || ""}
                    onChange={(e) => handleAnswerChange(e.target.value)}
                  />
                )}
              </CardContent>
              <CardFooter className={`flex justify-between ${theme === 'light' ? "bg-white border-t border-gray-200" : "bg-gray-800 border-t border-gray-600"} p-4`}>
                <Button
                  onClick={handlePrevQuestion}
                  className={`${theme === 'light' ? "bg-gray-300 hover:bg-gray-400 text-gray-800" : "bg-gray-600 hover:bg-gray-700 text-white"} flex items-center`}
                  disabled={currentQuestionIndex === 0}
                >
                  <ArrowLeft className="mr-1" size={16} /> Previous
                </Button>
                {currentQuestionIndex < questions.length - 1 ? (
                  <Button
                    onClick={handleNextQuestion}
                    className={`${theme === 'light' ? "bg-blue-500 hover:bg-blue-600" : "bg-blue-600 hover:bg-blue-700"} text-white flex items-center`}
                  >
                    Next <ArrowRight className="ml-1" size={16} />
                  </Button>
                ) : (
                  <Button
                    onClick={handleSubmit}
                    className={`${theme === 'light' ? "bg-green-500 hover:bg-green-600" : "bg-green-600 hover:bg-green-700"} text-white flex items-center`}
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? "Submitting..." : "Submit"}
                  </Button>
                )}
              </CardFooter>
            </Card>

            {/* Progress Bar */}
            <div className={`mb-4 p-3 rounded-lg border shadow-md ${theme === 'light' ? "bg-white border-gray-300" : "bg-gray-900 border-gray-700"}`}>
              <div className="flex justify-between items-center mb-1">
                <span className={`text-sm font-medium ${theme === 'light' ? "text-gray-700" : "text-white"}`}>Progress</span>
                <span className={`text-sm font-medium ${theme === 'light' ? "text-blue-600" : "text-blue-400"}`}>
                  {Object.keys(answers).length} / {questions.length} Answered
                </span>
                <Button
                  onClick={handleSubmit}
                  className={`${theme === 'light' ? "bg-green-500 hover:bg-green-600" : "bg-green-600 hover:bg-green-700"} text-white flex items-center`}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Submitting..." : "Submit"}
                </Button>
              </div>
              <Progress 
                value={(Object.keys(answers).length / questions.length) * 100} 
                className="h-2" 
                style={{
                  "--progress-color": theme === 'light' ? "rgb(59, 130, 246)" : "rgb(59, 130, 246)"
                }}
              />
            </div>
          </>
        )}
      </div>
      
      {/* Floating Verification Badge */}
      <div className={`fixed bottom-4 right-4 flex items-center backdrop-blur-sm p-2 rounded-lg border shadow-md ${
        theme === 'light' 
          ? "bg-white bg-opacity-90 border-blue-300" 
          : "bg-gray-800 bg-opacity-80 border-blue-600"
      }`}>
        <Shield className={`mr-2 ${theme === 'light' ? "text-blue-500" : "text-blue-400"}`} size={14} />
        <span className={`text-xs ${theme === 'light' ? "text-blue-600" : "text-blue-300"}`}>Secure Testing Environment</span>
        <ExternalLink className={`ml-2 ${theme === 'light' ? "text-gray-500" : "text-gray-400"}`} size={12} />
      </div>

      <AlertDialog open={showTabSwitchWarning} onOpenChange={setShowTabSwitchWarning}>
        <AlertDialogContent className={`${theme === 'light' ? "bg-white border border-gray-300 text-gray-800" : "bg-gray-800 border border-gray-600 text-white"}`}>
          <AlertDialogHeader>
            <AlertDialogTitle className={theme === 'light' ? "text-yellow-600" : "text-yellow-400"}>Tab Switching Warning</AlertDialogTitle>
            <AlertDialogDescription className={theme === 'light' ? "text-gray-600" : "text-gray-300"}>
              You've switched tabs twice. <br /><br />
              <strong>Do not switch tabs again, or the test will be locked.</strong>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction 
              onClick={() => setShowTabSwitchWarning(false)}
              className={`${theme === 'light' ? "bg-blue-500 hover:bg-blue-600" : "bg-blue-600 hover:bg-blue-700"} text-white`}
            >
              Continue
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showExitDialog} onOpenChange={setShowExitDialog}>
        <AlertDialogContent className={`${theme === 'light' ? "bg-white border border-gray-300 text-gray-800" : "bg-gray-800 border border-gray-600 text-white"}`}>
          <AlertDialogHeader>
            <AlertDialogTitle className={theme === 'light' ? "text-red-600" : "text-red-400"}>Test Submission !</AlertDialogTitle>
            <AlertDialogDescription className={theme === 'light' ? "text-gray-600" : "text-gray-300"}>
              {exitReason} "Due to extremely high suspicious activity, you are required to submit the test. Please ensure you follow the test rules and guidelines to avoid this."
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction 
              onClick={handleSubmit}
              className={`${theme === 'light' ? "bg-red-500 hover:bg-red-600" : "bg-red-600 hover:bg-red-700"} text-white`}
            >
              Submit Test
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Toast Notifications */}
      <SonnerToaster position="top-center" richColors={true} />
      
      {/* Only render video proctoring if enabled */}

    {videoProctoringEnabled && <ProctoringVideo stream={activeStream} />}
    </div>
  );
}