const { Timer } = require('./timer');
const { TimeFormatter } = require('./progressBar');
const { NotificationManager } = require('./notificationManager');

class TimerManager {
  constructor() {
    this.timers = new Map();
    this.nextId = 1;
    this.mode = 'sequential'; // 'sequential' or 'parallel'
    this.currentSequenceIndex = 0;
    this.sequentialQueue = [];
    this.notificationManager = new NotificationManager();
  }

  parseTimeInterval(interval) {
    const TIME_MULTIPLIERS = {
      's': 1000,
      'm': 60000,
      'h': 3600000,
      'd': 86400000
    };

    const match = interval.match(/^(\d+)([smhd])$/);
    if (!match) {
      throw new Error('Invalid time format. Use format like: 10s, 5m, 1h, 2d');
    }
    
    return parseInt(match[1]) * TIME_MULTIPLIERS[match[2]];
  }

  createTimer(timeString, name = null, options = {}) {
    const duration = this.parseTimeInterval(timeString);
    const id = this.nextId++;
    const timerName = name || `Timer ${id}`;
    
    const timer = new Timer(id, duration, timerName, options);
    timer.setMode('single'); // Default mode
    this.timers.set(id, timer);
    
    return timer;
  }

  addSequentialTimer(timeString, name = null, options = {}) {
    const timer = this.createTimer(timeString, name, options);
    timer.setMode('sequential');
    this.sequentialQueue.push(timer);
    return timer;
  }

  addParallelTimer(timeString, name = null, options = {}) {
    const timer = this.createTimer(timeString, name, options);
    timer.setMode('parallel');
    return timer;
  }

  startSequential() {
    if (this.sequentialQueue.length === 0) {
      console.log('No timers in sequence');
      return;
    }

    this.mode = 'sequential';
    this.currentSequenceIndex = 0;
    
    console.log(`🚀 Starting sequential timers (${this.sequentialQueue.length} total)\n`);
    this.startNextSequentialTimer();
  }

  startNextSequentialTimer() {
    if (this.currentSequenceIndex >= this.sequentialQueue.length) {
      console.log('\n🎉 All sequential timers completed!');
      return;
    }

    const currentTimer = this.sequentialQueue[this.currentSequenceIndex];
    const remaining = this.sequentialQueue.length - this.currentSequenceIndex;
    
    console.log(`📍 Starting timer ${this.currentSequenceIndex + 1}/${this.sequentialQueue.length}: ${currentTimer.name}`);
    console.log(`⏳ ${remaining - 1} timer(s) remaining after this one\n`);

    // Override the timer's complete method to continue sequence
    const originalComplete = currentTimer.complete.bind(currentTimer);
    currentTimer.complete = () => {
      originalComplete();
      
      setTimeout(() => {
        this.currentSequenceIndex++;
        this.startNextSequentialTimer();
      }, 1000);
    };

    currentTimer.start();
  }

  startParallel(timerIds = null) {
    this.mode = 'parallel';
    const timersToStart = timerIds 
      ? timerIds.map(id => this.timers.get(id)).filter(t => t)
      : Array.from(this.timers.values()).filter(t => !t.isRunning && !t.isCompleted);

    if (timersToStart.length === 0) {
      console.log('No timers available to start');
      return;
    }

    console.log(`🚀 Starting ${timersToStart.length} parallel timers\n`);
    
    timersToStart.forEach(timer => {
      timer.start();
    });

    // Monitor completion
    this.monitorParallelCompletion(timersToStart);
  }

  monitorParallelCompletion(timers) {
    const checkInterval = setInterval(() => {
      const stillRunning = timers.filter(t => t.isRunning);
      
      if (stillRunning.length === 0) {
        clearInterval(checkInterval);
        console.log('\n🎉 All parallel timers completed!');
      }
    }, 1000);
  }

  pauseTimer(id) {
    const timer = this.timers.get(id);
    if (timer && timer.pause()) {
      console.log(`⏸️  Paused: ${timer.name}`);
      return true;
    }
    return false;
  }

  resumeTimer(id) {
    const timer = this.timers.get(id);
    if (timer && timer.resume()) {
      console.log(`▶️  Resumed: ${timer.name}`);
      return true;
    }
    return false;
  }

  cancelTimer(id) {
    const timer = this.timers.get(id);
    if (timer) {
      timer.cancel();
      console.log(`❌ Cancelled: ${timer.name}`);
      return true;
    }
    return false;
  }

  cancelAll() {
    let cancelled = 0;
    this.timers.forEach(timer => {
      if (timer.isRunning) {
        timer.cancel();
        cancelled++;
      }
    });
    
    this.sequentialQueue = [];
    this.currentSequenceIndex = 0;
    
    console.log(`❌ Cancelled ${cancelled} active timer(s)`);
    return cancelled;
  }

  listTimers() {
    const timerList = Array.from(this.timers.values()).map(timer => timer.getInfo());
    
    if (timerList.length === 0) {
      console.log('No timers created');
      return;
    }

    console.log('\n📋 Timer Status:');
    console.log('================');
    
    timerList.forEach(info => {
      const statusIcon = this.getStatusIcon(info.status);
      const remainingTime = info.remaining > 0 ? TimeFormatter.formatTime(info.remaining) : 'N/A';
      
      console.log(`${statusIcon} [${info.id}] ${info.name}`);
      console.log(`   Status: ${info.status} | Remaining: ${remainingTime}`);
      
      if (info.options.message) {
        console.log(`   Message: "${info.options.message}"`);
      }
      console.log();
    });
  }

  getStatusIcon(status) {
    const icons = {
      'running': '🟢',
      'paused': '🟡',
      'completed': '✅',
      'pending': '⭕'
    };
    return icons[status] || '❓';
  }

  getActiveTimersCount() {
    return Array.from(this.timers.values()).filter(t => t.isRunning).length;
  }

  cleanup() {
    this.timers.forEach(timer => timer.cancel());
    this.timers.clear();
    this.sequentialQueue = [];
    this.currentSequenceIndex = 0;
  }
}

module.exports = { TimerManager };