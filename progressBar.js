class TimeFormatter {
  static formatTime(ms, preferredUnit = 'auto') {
    const seconds = Math.ceil(ms / 1000);
    
    if (preferredUnit === 'auto') {
      return this.formatAutoUnit(seconds);
    }
    
    return this.formatSpecificUnit(seconds, preferredUnit);
  }
  
  static formatAutoUnit(seconds) {
    if (seconds < 60) {
      return `${seconds}s`;
    } else if (seconds < 3600) {
      const mins = Math.floor(seconds / 60);
      const secs = seconds % 60;
      return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
    } else if (seconds < 86400) {
      const hours = Math.floor(seconds / 3600);
      const mins = Math.floor((seconds % 3600) / 60);
      const secs = seconds % 60;
      
      if (secs > 0) return `${hours}h ${mins}m ${secs}s`;
      if (mins > 0) return `${hours}h ${mins}m`;
      return `${hours}h`;
    } else {
      const days = Math.floor(seconds / 86400);
      const hours = Math.floor((seconds % 86400) / 3600);
      const mins = Math.floor((seconds % 3600) / 60);
      
      if (mins > 0) return `${days}d ${hours}h ${mins}m`;
      if (hours > 0) return `${days}d ${hours}h`;
      return `${days}d`;
    }
  }
  
  static formatSpecificUnit(seconds, unit) {
    switch (unit) {
      case 's': return `${seconds}s`;
      case 'm': return `${Math.ceil(seconds / 60)}m`;
      case 'h': return `${Math.ceil(seconds / 3600)}h`;
      case 'd': return `${Math.ceil(seconds / 86400)}d`;
      default: return this.formatAutoUnit(seconds);
    }
  }
  
  static detectOriginalUnit(timeString) {
    const match = timeString.match(/[smhd]$/);
    return match ? match[0] : 's';
  }
}

class ProgressBar {
  constructor(totalTime, options = {}) {
    this.totalTime = totalTime;
    this.startTime = Date.now();
    this.label = options.label || 'Timer';
    this.barWidth = options.barWidth || 40;
    this.updateInterval = options.updateInterval || 100;
    this.timeDisplayMode = options.timeDisplayMode || 'auto';
    this.originalUnit = options.originalUnit || 's';
    this.interval = null;
  }

  start() {
    this.update();
    this.interval = setInterval(() => {
      this.update();
    }, this.updateInterval);
  }

  stop() {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
  }

  update() {
    const elapsed = Date.now() - this.startTime;
    const remaining = Math.max(0, this.totalTime - elapsed);
    const progress = Math.min(1, elapsed / this.totalTime);

    if (remaining <= 0) {
      this.renderComplete();
      this.stop();
      return;
    }

    this.render(progress, remaining);
  }

  render(progress, remaining) {
    const filled = Math.round(this.barWidth * progress);
    const empty = this.barWidth - filled;
    
    const bar = '█'.repeat(filled) + '░'.repeat(empty);
    const percentage = Math.round(progress * 100);
    const timeLeft = this.formatRemainingTime(remaining);
    
    process.stdout.write(`\r${this.label}: [${bar}] ${percentage}% - ${timeLeft} remaining`);
  }

  renderComplete() {
    const bar = '█'.repeat(this.barWidth);
    // Clear the entire line first, then write the completion text
    const completionText = `\r${this.label}: [${bar}] 100% - Complete!`;
    // Add spaces to ensure we overwrite any remaining characters
    const paddedText = completionText.padEnd(80, ' ');
    process.stdout.write(paddedText);
    console.log();
  }

  formatRemainingTime(ms) {
    switch (this.timeDisplayMode) {
      case 'original':
        return TimeFormatter.formatSpecificUnit(Math.ceil(ms / 1000), this.originalUnit);
      case 'smart':
        return this.getSmartFormat(ms);
      case 'auto':
      default:
        return TimeFormatter.formatTime(ms, 'auto');
    }
  }

  getSmartFormat(ms) {
    const totalSeconds = Math.ceil(this.totalTime / 1000);
    const remainingSeconds = Math.ceil(ms / 1000);
    
    if (totalSeconds < 120) return TimeFormatter.formatSpecificUnit(remainingSeconds, 's');
    if (totalSeconds < 7200) return TimeFormatter.formatSpecificUnit(remainingSeconds, 'm');
    if (totalSeconds < 172800) return TimeFormatter.formatSpecificUnit(remainingSeconds, 'h');
    return TimeFormatter.formatSpecificUnit(remainingSeconds, 'd');
  }

  setTimeDisplayMode(mode, originalUnit = null) {
    this.timeDisplayMode = mode;
    if (originalUnit) this.originalUnit = originalUnit;
  }
}

module.exports = { ProgressBar, TimeFormatter };