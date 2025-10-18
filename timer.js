const { ProgressBar, TimeFormatter } = require('./progressBar');
const { NotificationManager } = require('./notificationManager');
const { TimerAnalytics } = require('./timerAnalytics');
const player = require('node-wav-player');
const path = require('path');

class Timer {
  constructor(id, duration, name = null, options = {}) {
    this.id = id;
    this.duration = duration;
    this.name = name || `Timer ${id}`;
    this.startTime = null;
    this.endTime = null;
    this.isRunning = false;
    this.isCompleted = false;
    this.isPaused = false;
    this.pausedDuration = 0;
    this.progressBar = null;
    this.timeout = null;
    this.notificationManager = new NotificationManager();
    this.analytics = new TimerAnalytics();
    this.options = {
      sound: options.sound || 'bell',
      message: options.message || null,
      silent: options.silent || false,
      notifications: options.notifications !== false, // Default enabled
      notificationSound: options.notificationSound !== false, // Default enabled
      ...options
    };
    
    // Configure notification preferences based on timer options
    if (this.options.silent) {
      this.notificationManager.setDefaultOptions({ sound: false });
    }
  }

  start() {
    if (this.isRunning || this.isCompleted) return false;
    
    this.startTime = Date.now();
    this.endTime = this.startTime + this.duration;
    this.isRunning = true;
    
    // Create progress bar
    const originalUnit = this.detectUnit();
    this.progressBar = new ProgressBar(this.duration, {
      label: this.name,
      timeDisplayMode: 'smart',
      originalUnit: originalUnit,
      barWidth: 40,
      updateInterval: 100
    });
    
    this.progressBar.start();
    
    // Set completion timeout
    this.timeout = setTimeout(() => {
      this.complete();
    }, this.duration);
    
    return true;
  }

  complete() {
    if (this.isCompleted) return;
    
    this.isRunning = false;
    this.isCompleted = true;
    
    // Calculate actual duration
    const actualDuration = this.getElapsedTime();
    
    // Record timer completion in analytics
    this.recordTimerEvent(true, actualDuration);
    
    // Stop the progress bar first and ensure it's fully stopped
    if (this.progressBar) {
      this.progressBar.stop();
      // Small delay to ensure any pending updates are cleared
      setTimeout(() => {
        this.progressBar.renderComplete();
      }, 50);
    }
    
    // Add a small delay before showing completion message to avoid text overlap
    setTimeout(() => {
      console.log(`🎯 ${this.name} completed!`);
      
      if (this.options.message) {
        console.log(`💬 ${this.options.message}`);
      }
      
      // Send desktop notification if enabled
      if (this.options.notifications && this.notificationManager.isEnabled()) {
        this.sendCompletionNotification();
      }
      
      if (!this.options.silent) {
        this.playSound();
      }
    }, 100);
  }

  async sendCompletionNotification() {
    try {
      const notificationOptions = {
        type: 'complete',
        sound: this.options.notificationSound && !this.options.silent
      };

      await this.notificationManager.sendTimerCompleteNotification(
        this.name,
        this.options.message,
        notificationOptions
      );
    } catch (error) {
      // Fail silently for notifications to not disrupt timer functionality
      console.error('Failed to send notification:', error.message);
    }
  }

  pause() {
    if (!this.isRunning || this.isPaused) return false;
    
    this.isPaused = true;
    this.pausedAt = Date.now();
    
    if (this.timeout) {
      clearTimeout(this.timeout);
      this.timeout = null;
    }
    
    if (this.progressBar) {
      this.progressBar.stop();
    }
    
    return true;
  }

  resume() {
    if (!this.isPaused) return false;
    
    const pauseDuration = Date.now() - this.pausedAt;
    this.pausedDuration += pauseDuration;
    this.endTime += pauseDuration;
    
    this.isPaused = false;
    
    const remainingTime = this.endTime - Date.now();
    if (remainingTime > 0) {
      this.timeout = setTimeout(() => {
        this.complete();
      }, remainingTime);
      
      if (this.progressBar) {
        this.progressBar.start();
      }
    }
    
    return true;
  }

  cancel() {
    this.isRunning = false;
    this.isCompleted = true;
    
    // Record timer cancellation in analytics
    const actualDuration = this.getElapsedTime();
    this.recordTimerEvent(false, actualDuration);
    
    if (this.timeout) {
      clearTimeout(this.timeout);
      this.timeout = null;
    }
    
    if (this.progressBar) {
      this.progressBar.stop();
    }
  }

  async recordTimerEvent(completed, actualDuration) {
    try {
      await this.analytics.recordTimer({
        name: this.name,
        duration: this.duration,
        actualDuration: actualDuration,
        completed: completed,
        startTime: this.startTime,
        endTime: Date.now(),
        message: this.options.message,
        mode: this.mode || 'single'
      });
    } catch (error) {
      // Fail silently to not disrupt timer functionality
      console.error('Failed to record analytics:', error.message);
    }
  }

  setMode(mode) {
    this.mode = mode;
  }

  getRemainingTime() {
    if (!this.isRunning || this.isPaused) return 0;
    return Math.max(0, this.endTime - Date.now());
  }

  getElapsedTime() {
    if (!this.startTime) return 0;
    const current = this.isPaused ? this.pausedAt : Date.now();
    return current - this.startTime - this.pausedDuration;
  }

  detectUnit() {
    if (this.duration < 120000) return 's';
    if (this.duration < 7200000) return 'm';
    if (this.duration < 172800000) return 'h';
    return 'd';
  }

  async playSound() {
    try {
      const soundFile = this.getSoundFile();
      await player.play({
        path: soundFile,
        sync: false
      });
    } catch (error) {
      console.error('Audio playback failed:', error.message);
      process.stdout.write('\x07');
    }
  }

  getSoundFile() {
    const soundMap = {
      'bell': 'bell.wav',
      'alarm': 'bell.wav', // For now, using same file
      'gentle': 'bell.wav'
    };
    
    const fileName = soundMap[this.options.sound] || 'bell.wav';
    return path.join(__dirname, 'sounds', fileName);
  }

  getStatus() {
    if (this.isCompleted) return 'completed';
    if (this.isPaused) return 'paused';
    if (this.isRunning) return 'running';
    return 'pending';
  }

  getInfo() {
    return {
      id: this.id,
      name: this.name,
      duration: this.duration,
      status: this.getStatus(),
      remaining: this.getRemainingTime(),
      elapsed: this.getElapsedTime(),
      options: this.options
    };
  }
}

module.exports = { Timer };