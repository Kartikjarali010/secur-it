// vm.jsx
// This file contains the VM detection functions.
// DO NOT MODIFY THESE FUNCTIONS.
export function isVirtualMachine() {
    return new Promise(resolve => {
      const indicators = [];
      
      Promise.all([
        checkWebGLRenderers(),
        checkHardwareSpecs(),
        checkScreenProperties(),
        checkNavigatorProperties(),
        checkBrowserFeatures(),
        checkNavigatorPlugins(),
        checkDevicePixelRatio(),
        checkWebGLExtensions()
      ]).then(results => {
        results.forEach(result => {
          indicators.push(...result.indicators);
        });
        
        const totalWeight = indicators.reduce((sum, indicator) => sum + indicator.weight, 0);
        const isVM = totalWeight >= 4;
        const maybe = totalWeight >= 2 && totalWeight < 4;
        // For our purposes, consider any VM or uncertain ("maybe") as a VM.
        resolve(isVM || maybe);
      });
    });
  }
  
  function checkWebGLRenderers() {
    return new Promise(resolve => {
      const indicators = [];
      try {
        const canvas = document.createElement('canvas');
        const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
        if (gl) {
          const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
          if (debugInfo) {
            const renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '';
            const rendererLower = renderer.toLowerCase();
            const vmRenderers = ["vmware", "virtualbox", "virtual", "qemu", "llvmpipe", "swiftshader", "virgl", "virtio"];
            for (const vmRender of vmRenderers) {
              if (rendererLower.includes(vmRender)) {
                indicators.push({
                  name: `Virtual graphics adapter detected: ${vmRender} (${renderer})`,
                  weight: 3,
                  strong: true
                });
                break;
              }
            }
            if (!indicators.length) {
              if (rendererLower.includes("software") || rendererLower.includes("mesa") || rendererLower.includes("llvm")) {
                indicators.push({
                  name: `Software rendering detected: ${renderer}`,
                  weight: 1,
                  strong: false
                });
              }
            }
          }
        }
      } catch (e) {}
      resolve({ indicators });
    });
  }
  
  function checkHardwareSpecs() {
    return new Promise(resolve => {
      const indicators = [];
      if (navigator.hardwareConcurrency !== undefined) {
        if (navigator.hardwareConcurrency === 1) {
          indicators.push({
            name: "Single CPU core (strong VM indicator)",
            weight: 2,
            strong: true
          });
        } else if (navigator.hardwareConcurrency < 4) {
          indicators.push({
            name: `Low CPU core count: ${navigator.hardwareConcurrency}`,
            weight: 0.5,
            strong: false
          });
        }
      }
      if (navigator.deviceMemory !== undefined) {
        if (navigator.deviceMemory < 2) {
          indicators.push({
            name: `Very low device memory: ${navigator.deviceMemory}GB`,
            weight: 1,
            strong: false
          });
        }
      }
      performBenchmark().then(result => {
        if (result.isVeryUnusual) {
          indicators.push({
            name: `Extremely unusual performance: ${result.duration.toFixed(2)}ms`,
            weight: 1.5,
            strong: false
          });
        } else if (result.isUnusual) {
          indicators.push({
            name: `Unusual performance: ${result.duration.toFixed(2)}ms`,
            weight: 0.5,
            strong: false
          });
        }
        resolve({ indicators });
      });
    });
  }
  
  function performBenchmark() {
    return new Promise(resolve => {
      const startTime = performance.now();
      let result = 0;
      for (let i = 0; i < 1000000; i++) {
        result += Math.sqrt(i) * Math.cos(i);
      }
      const endTime = performance.now();
      const duration = endTime - startTime;
      const isVeryUnusual = duration < 15 || duration > 2000;
      const isUnusual = duration < 40 || duration > 1000;
      resolve({ duration, isUnusual, isVeryUnusual });
    });
  }
  
  function checkScreenProperties() {
    return new Promise(resolve => {
      const indicators = [];
      const currentResolution = `${window.screen.width}x${window.screen.height}`;
      if (window.screen.width % 64 === 0 && window.screen.height % 64 === 0) {
        const commonVMResolutions = ["800x600", "1024x768", "1280x1024", "1440x900"];
        if (commonVMResolutions.includes(currentResolution)) {
          indicators.push({
            name: `Common VM default resolution: ${currentResolution}`,
            weight: 0.5,
            strong: false
          });
        }
      }
      if (window.screen.colorDepth < 24) {
        indicators.push({
          name: `Low color depth: ${window.screen.colorDepth} bits`,
          weight: 1,
          strong: false
        });
      }
      resolve({ indicators });
    });
  }
  
  function checkNavigatorProperties() {
    return new Promise(resolve => {
      const indicators = [];
      const userAgent = navigator.userAgent.toLowerCase();
      const vmStrings = ["vmware", "virtualbox", "qemu", "xen"];
      for (const vmString of vmStrings) {
        if (userAgent.includes(vmString)) {
          indicators.push({
            name: `VM name in user agent: ${vmString}`,
            weight: 3,
            strong: true
          });
          break;
        }
      }
      const timezoneOffset = new Date().getTimezoneOffset();
      if (timezoneOffset === 0) {
        const browserLanguage = navigator.language || navigator.userLanguage || '';
        if (browserLanguage && !["en-GB", "pt-PT", "es-ES", "fr-FR", "en-IE"].includes(browserLanguage)) {
          indicators.push({
            name: `Possible timezone mismatch: UTC with ${browserLanguage}`,
            weight: 0.5,
            strong: false
          });
        }
      }
      const vendor = (navigator.vendor || "").toLowerCase();
      const vendorIndicators = ["vmware", "virtual"];
      for (const v of vendorIndicators) {
        if (vendor.includes(v)) {
          indicators.push({
            name: `VM vendor hint in navigator.vendor: ${v}`,
            weight: 2,
            strong: true
          });
          break;
        }
      }
      resolve({ indicators });
    });
  }
  
  function checkBrowserFeatures() {
    return new Promise(resolve => {
      const indicators = [];
      const missingFeatures = [];
      try {
        const canvas = document.createElement('canvas');
        const gl = canvas.getContext('webgl');
        if (!gl) {
          missingFeatures.push("WebGL");
        }
      } catch (e) {
        missingFeatures.push("WebGL");
      }
      if (typeof AudioContext === 'undefined' && typeof webkitAudioContext === 'undefined') {
        missingFeatures.push("AudioContext");
      }
      if (typeof Notification === 'undefined') {
        missingFeatures.push("Notifications");
      }
      if (missingFeatures.length >= 2) {
        indicators.push({
          name: `Missing browser features: ${missingFeatures.join(', ')}`,
          weight: 1,
          strong: false
        });
      }
      resolve({ indicators });
    });
  }
  
  function checkNavigatorPlugins() {
    return new Promise(resolve => {
      const indicators = [];
      if (navigator.plugins && navigator.plugins.length === 0) {
        indicators.push({
          name: "No browser plugins detected (weak indicator)",
          weight: 0.5,
          strong: false
        });
      }
      resolve({ indicators });
    });
  }
  
  function checkDevicePixelRatio() {
    return new Promise(resolve => {
      const indicators = [];
      const dpr = window.devicePixelRatio;
      if (dpr === 1) {
        indicators.push({
          name: `Standard device pixel ratio: ${dpr} (common in VMs)`,
          weight: 0.3,
          strong: false
        });
      }
      resolve({ indicators });
    });
  }
  
  function checkWebGLExtensions() {
    return new Promise(resolve => {
      const indicators = [];
      try {
        const canvas = document.createElement('canvas');
        const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
        if (gl) {
          const extensions = gl.getSupportedExtensions() || [];
          const expectedExtensions = ["OES_texture_float", "OES_standard_derivatives"];
          expectedExtensions.forEach(ext => {
            if (!extensions.includes(ext)) {
              indicators.push({
                name: `Missing expected WebGL extension: ${ext}`,
                weight: 0.5,
                strong: false
              });
            }
          });
        }
      } catch (e) {}
      resolve({ indicators });
    });
  }