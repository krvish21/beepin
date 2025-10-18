const notifier = require('node-notifier');
const path = require('path');

class NotificationManager {
  constructor() {
    this.defaultOptions = {
      title: 'Beepin Timer',
      sound: true,
      wait: false,
      timeout: 5
    };
  }

  async sendTimerCompleteNotification(timerName, customMessage = null, options = {}) {
    const notification = {
      ...this.defaultOptions,
      title: this.getNotificationTitle(timerName),
      message: customMessage || this.getDefaultMessage(timerName),
      icon: this.getNotificationIcon(options.type || 'complete'),
      ...options
    };

    try {
      return new Promise((resolve, reject) => {
        notifier.notify(notification, (err, response) => {
          if (err) {
            console.error('Notification error:', err.message);
            reject(err);
          } else {
            resolve(response);
          }
        });
      });
    } catch (error) {
      console.error('Failed to send notification:', error.message);
    }
  }

  async sendSequenceNotification(completedCount, totalCount, customMessage = null) {
    const message = customMessage || `Timer ${completedCount} of ${totalCount} completed`;
    
    const notification = {
      ...this.defaultOptions,
      title: 'Beepin Sequence Progress',
      message: message,
      icon: this.getNotificationIcon('sequence'),
      sound: false // Less intrusive for sequence updates
    };

    try {
      notifier.notify(notification);
    } catch (error) {
      console.error('Failed to send sequence notification:', error.message);
    }
  }

  async sendAllCompleteNotification(totalTimers, customMessage = null) {
    const message = customMessage || `All ${totalTimers} timers completed! 🎉`;
    
    const notification = {
      ...this.defaultOptions,
      title: 'Beepin Complete!',
      message: message,
      icon: this.getNotificationIcon('all-complete'),
      sound: true,
      timeout: 8 // Show longer for completion
    };

    try {
      notifier.notify(notification);
    } catch (error) {
      console.error('Failed to send completion notification:', error.message);
    }
  }

  async sendParallelCompleteNotification(timerName, remainingCount, customMessage = null) {
    const message = customMessage || `${timerName} finished! ${remainingCount} timer(s) still running`;
    
    const notification = {
      ...this.defaultOptions,
      title: 'Beepin Parallel Timer',
      message: message,
      icon: this.getNotificationIcon('parallel'),
      sound: remainingCount === 0 // Only sound when last timer completes
    };

    try {
      notifier.notify(notification);
    } catch (error) {
      console.error('Failed to send parallel notification:', error.message);
    }
  }

  getNotificationTitle(timerName) {
    return `${timerName} Complete!`;
  }

  getDefaultMessage(timerName) {
    const messages = [
      `Time's up for ${timerName}!`,
      `${timerName} finished - time for the next step!`,
      `Ding! ${timerName} is done.`,
      `${timerName} completed successfully!`
    ];
    
    return messages[Math.floor(Math.random() * messages.length)];
  }

  getNotificationIcon(type) {
    // For Windows, we can use built-in icons or custom ones
    const iconMap = {
      'complete': this.getIconPath('timer-complete.ico') || undefined,
      'sequence': this.getIconPath('timer-sequence.ico') || undefined,
      'parallel': this.getIconPath('timer-parallel.ico') || undefined,
      'all-complete': this.getIconPath('timer-success.ico') || undefined
    };

    return iconMap[type];
  }

  getIconPath(iconName) {
    try {
      const iconPath = path.join(__dirname, 'assets', 'icons', iconName);
      // For now, return undefined - icons can be added later
      return undefined;
    } catch (error) {
      return undefined;
    }
  }

  // Test notification method
  async testNotification() {
    const notification = {
      ...this.defaultOptions,
      title: 'Beepin Test',
      message: 'Desktop notifications are working! 🔔',
      sound: true
    };

    try {
      notifier.notify(notification);
      console.log('✅ Test notification sent successfully');
    } catch (error) {
      console.error('❌ Test notification failed:', error.message);
    }
  }

  // Configure notification preferences
  setDefaultOptions(options) {
    this.defaultOptions = {
      ...this.defaultOptions,
      ...options
    };
  }

  // Disable notifications (for silent mode)
  disable() {
    this.disabled = true;
  }

  enable() {
    this.disabled = false;
  }

  isEnabled() {
    return !this.disabled;
  }
}

module.exports = { NotificationManager };