const fs = require('fs').promises;
const path = require('path');

class TimerAnalytics {
  constructor() {
    this.historyFile = path.join(__dirname, 'data', 'timer_history.json');
    this.statsFile = path.join(__dirname, 'data', 'timer_stats.json');
    this.dataDir = path.join(__dirname, 'data');
    this.history = [];
    this.stats = {
      totalTimers: 0,
      completedTimers: 0,
      totalDuration: 0,
      completedDuration: 0,
      streaks: {
        current: 0,
        best: 0,
        lastTimerDate: null
      },
      categories: {},
      dailyStats: {}
    };
    
    this.initializeStorage();
  }

  async initializeStorage() {
    try {
      // Create data directory if it doesn't exist
      await fs.mkdir(this.dataDir, { recursive: true });
      
      // Load existing history and stats
      await this.loadHistory();
      await this.loadStats();
    } catch (error) {
      console.error('Failed to initialize analytics storage:', error.message);
    }
  }

  async loadHistory() {
    try {
      const data = await fs.readFile(this.historyFile, 'utf8');
      this.history = JSON.parse(data);
    } catch (error) {
      // File doesn't exist yet, start with empty history
      this.history = [];
    }
  }

  async loadStats() {
    try {
      const data = await fs.readFile(this.statsFile, 'utf8');
      this.stats = { ...this.stats, ...JSON.parse(data) };
    } catch (error) {
      // File doesn't exist yet, keep default stats
    }
  }

  async saveHistory() {
    try {
      await fs.writeFile(this.historyFile, JSON.stringify(this.history, null, 2));
    } catch (error) {
      console.error('Failed to save history:', error.message);
    }
  }

  async saveStats() {
    try {
      await fs.writeFile(this.statsFile, JSON.stringify(this.stats, null, 2));
    } catch (error) {
      console.error('Failed to save stats:', error.message);
    }
  }

  // Record a timer event
  async recordTimer(timerData) {
    const record = {
      id: Date.now().toString(),
      name: timerData.name,
      duration: timerData.duration,
      actualDuration: timerData.actualDuration || timerData.duration,
      completed: timerData.completed,
      startTime: timerData.startTime,
      endTime: timerData.endTime,
      category: this.categorizeTimer(timerData.name),
      message: timerData.message || null,
      mode: timerData.mode || 'single', // single, sequential, parallel
      date: new Date().toISOString().split('T')[0], // YYYY-MM-DD
      timestamp: new Date().toISOString()
    };

    this.history.push(record);
    await this.updateStats(record);
    await this.saveHistory();
    await this.saveStats();
  }

  categorizeTimer(name) {
    const categories = {
      work: ['work', 'focus', 'meeting', 'call', 'study', 'presentation'],
      break: ['break', 'rest', 'pause', 'relax'],
      exercise: ['workout', 'exercise', 'cardio', 'warmup', 'cooldown', 'stretching'],
      cooking: ['cooking', 'pasta', 'rice', 'eggs', 'sauce'],
      beverages: ['tea', 'coffee'],
      meditation: ['meditation', 'mindfulness'],
      other: []
    };

    const lowerName = name.toLowerCase();
    
    for (const [category, keywords] of Object.entries(categories)) {
      if (keywords.some(keyword => lowerName.includes(keyword))) {
        return category;
      }
    }
    
    return 'other';
  }

  async updateStats(record) {
    const today = new Date().toISOString().split('T')[0];
    
    // Update basic stats
    this.stats.totalTimers++;
    this.stats.totalDuration += record.duration;
    
    if (record.completed) {
      this.stats.completedTimers++;
      this.stats.completedDuration += record.actualDuration;
      
      // Update streaks
      await this.updateStreaks(today);
    } else {
      // Reset current streak if timer was not completed
      this.stats.streaks.current = 0;
    }
    
    // Update category stats
    if (!this.stats.categories[record.category]) {
      this.stats.categories[record.category] = {
        total: 0,
        completed: 0,
        totalDuration: 0,
        completedDuration: 0
      };
    }
    
    const categoryStats = this.stats.categories[record.category];
    categoryStats.total++;
    categoryStats.totalDuration += record.duration;
    
    if (record.completed) {
      categoryStats.completed++;
      categoryStats.completedDuration += record.actualDuration;
    }
    
    // Update daily stats
    if (!this.stats.dailyStats[today]) {
      this.stats.dailyStats[today] = {
        total: 0,
        completed: 0,
        totalDuration: 0,
        completedDuration: 0
      };
    }
    
    const dailyStats = this.stats.dailyStats[today];
    dailyStats.total++;
    dailyStats.totalDuration += record.duration;
    
    if (record.completed) {
      dailyStats.completed++;
      dailyStats.completedDuration += record.actualDuration;
    }
  }

  async updateStreaks(today) {
    const lastDate = this.stats.streaks.lastTimerDate;
    
    if (!lastDate) {
      // First timer ever
      this.stats.streaks.current = 1;
      this.stats.streaks.best = 1;
    } else {
      const daysDiff = this.getDaysDifference(lastDate, today);
      
      if (daysDiff === 0) {
        // Same day, streak continues
      } else if (daysDiff === 1) {
        // Next day, increment streak
        this.stats.streaks.current++;
        if (this.stats.streaks.current > this.stats.streaks.best) {
          this.stats.streaks.best = this.stats.streaks.current;
        }
      } else {
        // Gap in days, reset streak
        this.stats.streaks.current = 1;
      }
    }
    
    this.stats.streaks.lastTimerDate = today;
  }

  getDaysDifference(date1, date2) {
    const d1 = new Date(date1);
    const d2 = new Date(date2);
    const diffTime = Math.abs(d2 - d1);
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }

  // Generate completion rate
  getCompletionRate() {
    if (this.stats.totalTimers === 0) return 0;
    return (this.stats.completedTimers / this.stats.totalTimers * 100).toFixed(1);
  }

  // Get productivity metrics
  getProductivityMetrics() {
    const completionRate = this.getCompletionRate();
    const avgTimerDuration = this.stats.totalTimers > 0 
      ? (this.stats.totalDuration / this.stats.totalTimers / 1000 / 60).toFixed(1)
      : 0;
    
    const totalHours = (this.stats.completedDuration / 1000 / 60 / 60).toFixed(1);
    
    return {
      completionRate: `${completionRate}%`,
      totalTimers: this.stats.totalTimers,
      completedTimers: this.stats.completedTimers,
      totalProductiveHours: `${totalHours}h`,
      averageTimerLength: `${avgTimerDuration}min`,
      currentStreak: this.stats.streaks.current,
      bestStreak: this.stats.streaks.best
    };
  }

  // Generate weekly report
  async generateWeeklyReport() {
    const today = new Date();
    const weekAgo = new Date(today - 7 * 24 * 60 * 60 * 1000);
    
    const weeklyData = this.history.filter(record => {
      const recordDate = new Date(record.timestamp);
      return recordDate >= weekAgo && recordDate <= today;
    });
    
    const report = {
      period: `${weekAgo.toDateString()} - ${today.toDateString()}`,
      totalTimers: weeklyData.length,
      completedTimers: weeklyData.filter(r => r.completed).length,
      categories: {},
      dailyBreakdown: {},
      insights: []
    };
    
    // Category breakdown
    weeklyData.forEach(record => {
      if (!report.categories[record.category]) {
        report.categories[record.category] = { total: 0, completed: 0 };
      }
      report.categories[record.category].total++;
      if (record.completed) {
        report.categories[record.category].completed++;
      }
    });
    
    // Daily breakdown
    weeklyData.forEach(record => {
      const date = record.date;
      if (!report.dailyBreakdown[date]) {
        report.dailyBreakdown[date] = { total: 0, completed: 0 };
      }
      report.dailyBreakdown[date].total++;
      if (record.completed) {
        report.dailyBreakdown[date].completed++;
      }
    });
    
    // Generate insights
    this.generateInsights(report, weeklyData);
    
    return report;
  }

  // Generate monthly report
  async generateMonthlyReport() {
    const today = new Date();
    const monthAgo = new Date(today.getFullYear(), today.getMonth() - 1, today.getDate());
    
    const monthlyData = this.history.filter(record => {
      const recordDate = new Date(record.timestamp);
      return recordDate >= monthAgo && recordDate <= today;
    });
    
    const report = {
      period: `${monthAgo.toDateString()} - ${today.toDateString()}`,
      totalTimers: monthlyData.length,
      completedTimers: monthlyData.filter(r => r.completed).length,
      totalHours: (monthlyData.filter(r => r.completed)
        .reduce((sum, r) => sum + r.actualDuration, 0) / 1000 / 60 / 60).toFixed(1),
      categories: {},
      weeklyTrends: {},
      insights: []
    };
    
    // Category analysis
    monthlyData.forEach(record => {
      if (!report.categories[record.category]) {
        report.categories[record.category] = { 
          total: 0, 
          completed: 0, 
          hours: 0 
        };
      }
      report.categories[record.category].total++;
      if (record.completed) {
        report.categories[record.category].completed++;
        report.categories[record.category].hours += record.actualDuration / 1000 / 60 / 60;
      }
    });
    
    this.generateInsights(report, monthlyData);
    
    return report;
  }

  generateInsights(report, data) {
    const completionRate = report.totalTimers > 0 
      ? (report.completedTimers / report.totalTimers * 100).toFixed(1)
      : 0;
    
    report.insights.push(`Overall completion rate: ${completionRate}%`);
    
    // Best performing category
    const bestCategory = Object.entries(report.categories)
      .sort((a, b) => (b[1].completed / b[1].total) - (a[1].completed / a[1].total))[0];
    
    if (bestCategory) {
      const rate = (bestCategory[1].completed / bestCategory[1].total * 100).toFixed(1);
      report.insights.push(`Best category: ${bestCategory[0]} (${rate}% completion)`);
    }
    
    // Most productive day
    if (report.dailyBreakdown) {
      const bestDay = Object.entries(report.dailyBreakdown)
        .sort((a, b) => b[1].completed - a[1].completed)[0];
      
      if (bestDay) {
        report.insights.push(`Most productive day: ${bestDay[0]} (${bestDay[1].completed} timers completed)`);
      }
    }
  }

  // Export to CSV
  async exportToCSV(filename = null) {
    if (!filename) {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
      filename = `beepin-history-${timestamp}.csv`;
    }
    
    const csvPath = path.join(this.dataDir, filename);
    
    // CSV headers
    const headers = [
      'Date', 'Time', 'Name', 'Category', 'Duration (min)', 
      'Actual Duration (min)', 'Completed', 'Mode', 'Message'
    ];
    
    // Convert history to CSV rows
    const rows = this.history.map(record => [
      record.date,
      new Date(record.timestamp).toLocaleTimeString(),
      record.name,
      record.category,
      (record.duration / 1000 / 60).toFixed(1),
      (record.actualDuration / 1000 / 60).toFixed(1),
      record.completed ? 'Yes' : 'No',
      record.mode,
      record.message || ''
    ]);
    
    // Create CSV content
    const csvContent = [headers, ...rows]
      .map(row => row.map(field => `"${field}"`).join(','))
      .join('\n');
    
    await fs.writeFile(csvPath, csvContent);
    return csvPath;
  }

  // Get streak information
  getStreakInfo() {
    return {
      current: this.stats.streaks.current,
      best: this.stats.streaks.best,
      lastDate: this.stats.streaks.lastTimerDate,
      isActiveToday: this.stats.streaks.lastTimerDate === new Date().toISOString().split('T')[0]
    };
  }

  // Clean old data (keep last 6 months)
  async cleanOldData() {
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    
    const before = this.history.length;
    this.history = this.history.filter(record => 
      new Date(record.timestamp) >= sixMonthsAgo
    );
    const after = this.history.length;
    
    if (before !== after) {
      await this.saveHistory();
      console.log(`Cleaned ${before - after} old timer records`);
    }
  }
}

module.exports = { TimerAnalytics };