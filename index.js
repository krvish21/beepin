const player = require('node-wav-player');
const path = require('path');
const { ProgressBar, TimeFormatter } = require('./progressBar');
const { TimerManager } = require('./timerManager');
const { CLIParser } = require('./cliParser');
const { NotificationManager } = require('./notificationManager');
const { InteractiveCLI } = require('./interactiveCLI');
const { TimerAnalytics } = require('./timerAnalytics');

const TIME_MULTIPLIERS = {
  's': 1000,
  'm': 60000,
  'h': 3600000,
  'd': 86400000
};

// Global instances
let timerManager = new TimerManager();
const cliParser = new CLIParser();
const notificationManager = new NotificationManager();
const analytics = new TimerAnalytics();

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n\n👋 Shutting down beepin...');
  timerManager.cleanup();
  process.exit(0);
});

process.on('SIGTERM', () => {
  timerManager.cleanup();
  process.exit(0);
});

function beepin(args) {
  const parsed = cliParser.parse(args);
  
  try {
    switch (parsed.command) {
      case 'single':
        handleSingleTimer(parsed.timer);
        break;
        
      case 'sequential':
        handleSequentialTimers(parsed.timers);
        break;
        
      case 'parallel':
        handleParallelTimers(parsed.timers);
        break;
        
      case 'list':
        timerManager.listTimers();
        break;
        
      case 'cancel':
        if (parsed.timerId === 'all') {
          timerManager.cancelAll();
        } else {
          timerManager.cancelTimer(parsed.timerId);
        }
        break;
        
      case 'pause':
        timerManager.pauseTimer(parsed.timerId);
        break;
        
      case 'resume':
        timerManager.resumeTimer(parsed.timerId);
        break;
        
      case 'test':
        handleTestCommand(parsed.testType);
        break;
        
      case 'interactive':
        startInteractiveMode();
        break;
        
      case 'stats':
        handleStatsCommand(parsed.args);
        break;
        
      case 'report':
        handleReportCommand(parsed.reportType);
        break;
        
      case 'export':
        handleExportCommand(parsed.filename);
        break;
        
      case 'streak':
        handleStreakCommand();
        break;
        
      case 'help':
      default:
        cliParser.showHelp();
        break;
    }
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.log('\nUse "beepin help" for usage information.');
  }
}

function handleSingleTimer(timerConfig) {
  console.log(`🔔 Setting up timer: ${timerConfig.time}`);
  
  const timer = timerManager.createTimer(
    timerConfig.time,
    timerConfig.name,
    timerConfig.options
  );
  
  console.log(`Timer ID: ${timer.id}`);
  console.log(`Will beep at: ${new Date(Date.now() + timer.duration).toLocaleString()}\n`);
  
  timer.start();
}

function handleSequentialTimers(timers) {
  console.log(`🔗 Setting up ${timers.length} sequential timers:`);
  
  timers.forEach((timerConfig, index) => {
    const timer = timerManager.addSequentialTimer(
      timerConfig.time,
      timerConfig.name || `Step ${index + 1}`,
      timerConfig.options
    );
    console.log(`  ${index + 1}. [${timer.id}] ${timer.name} - ${timerConfig.time}`);
  });
  
  console.log();
  timerManager.startSequential();
}

function handleParallelTimers(timers) {
  console.log(`⚡ Setting up ${timers.length} parallel timers:`);
  
  const parallelTimers = timers.map((timerConfig, index) => {
    const timer = timerManager.addParallelTimer(
      timerConfig.time,
      timerConfig.name || `Timer ${index + 1}`,
      timerConfig.options
    );
    console.log(`  • [${timer.id}] ${timer.name} - ${timerConfig.time}`);
    return timer.id;
  });
  
  console.log();
  timerManager.startParallel(parallelTimers);
}

async function handleTestCommand(testType) {
  switch (testType) {
    case 'notification':
    case 'notify':
      console.log('🧪 Testing desktop notifications...');
      await notificationManager.testNotification();
      break;
    default:
      console.log('Available tests: notification');
      break;
  }
}

async function handleStatsCommand(args) {
  console.log('\n📊 Beepin Analytics Dashboard');
  console.log('================================');
  
  const metrics = analytics.getProductivityMetrics();
  
  console.log(`📈 Overall Performance:`);
  console.log(`   Completion Rate: ${metrics.completionRate}`);
  console.log(`   Total Timers: ${metrics.totalTimers}`);
  console.log(`   Completed Timers: ${metrics.completedTimers}`);
  console.log(`   Productive Hours: ${metrics.totalProductiveHours}`);
  console.log(`   Average Timer: ${metrics.averageTimerLength}`);
  
  console.log(`\n🔥 Streak Information:`);
  console.log(`   Current Streak: ${metrics.currentStreak} day(s)`);
  console.log(`   Best Streak: ${metrics.bestStreak} day(s)`);
  
  if (analytics.stats.categories && Object.keys(analytics.stats.categories).length > 0) {
    console.log(`\n📂 Category Breakdown:`);
    Object.entries(analytics.stats.categories).forEach(([category, stats]) => {
      const rate = stats.total > 0 ? ((stats.completed / stats.total) * 100).toFixed(1) : 0;
      const hours = (stats.completedDuration / 1000 / 60 / 60).toFixed(1);
      console.log(`   ${category}: ${stats.completed}/${stats.total} (${rate}%) - ${hours}h`);
    });
  }
  
  console.log(`\n💡 Try: 'beepin report weekly' or 'beepin export' for more details\n`);
}

async function handleReportCommand(reportType = 'weekly') {
  console.log('\n📋 Generating Report...\n');
  
  try {
    let report;
    
    if (reportType === 'monthly') {
      report = await analytics.generateMonthlyReport();
      console.log(`📅 Monthly Report: ${report.period}`);
    } else {
      report = await analytics.generateWeeklyReport();
      console.log(`📅 Weekly Report: ${report.period}`);
    }
    
    console.log(`===============================================`);
    console.log(`📊 Summary:`);
    console.log(`   Total Timers: ${report.totalTimers}`);
    console.log(`   Completed: ${report.completedTimers}`);
    
    if (report.totalHours) {
      console.log(`   Total Hours: ${report.totalHours}h`);
    }
    
    if (Object.keys(report.categories).length > 0) {
      console.log(`\n📂 Category Performance:`);
      Object.entries(report.categories)
        .sort((a, b) => b[1].completed - a[1].completed)
        .forEach(([category, stats]) => {
          const rate = stats.total > 0 ? ((stats.completed / stats.total) * 100).toFixed(1) : 0;
          console.log(`   ${category}: ${stats.completed}/${stats.total} (${rate}%)`);
        });
    }
    
    if (report.dailyBreakdown && Object.keys(report.dailyBreakdown).length > 0) {
      console.log(`\n📅 Daily Breakdown:`);
      Object.entries(report.dailyBreakdown)
        .sort((a, b) => new Date(a[0]) - new Date(b[0]))
        .forEach(([date, stats]) => {
          const dayName = new Date(date).toLocaleDateString('en-US', { weekday: 'short' });
          console.log(`   ${dayName} ${date}: ${stats.completed}/${stats.total} completed`);
        });
    }
    
    if (report.insights.length > 0) {
      console.log(`\n💡 Insights:`);
      report.insights.forEach(insight => {
        console.log(`   • ${insight}`);
      });
    }
    
    console.log();
    
  } catch (error) {
    console.error('❌ Failed to generate report:', error.message);
  }
}

async function handleExportCommand(filename) {
  console.log('\n💾 Exporting timer history to CSV...\n');
  
  try {
    const csvPath = await analytics.exportToCSV(filename);
    console.log(`✅ Export successful!`);
    console.log(`📁 File saved: ${csvPath}`);
    console.log(`📊 Total records: ${analytics.history.length}`);
    
    if (analytics.history.length > 0) {
      const recent = analytics.history.slice(-3);
      console.log(`\n📝 Recent entries preview:`);
      recent.forEach(record => {
        const completedIcon = record.completed ? '✅' : '❌';
        const duration = (record.duration / 1000 / 60).toFixed(1);
        console.log(`   ${completedIcon} ${record.date} - ${record.name} (${duration}m)`);
      });
    }
    
    console.log();
    
  } catch (error) {
    console.error('❌ Failed to export data:', error.message);
  }
}

async function handleStreakCommand() {
  console.log('\n🔥 Timer Streak Information');
  console.log('============================');
  
  const streakInfo = analytics.getStreakInfo();
  
  console.log(`Current Streak: ${streakInfo.current} day(s)`);
  console.log(`Best Streak: ${streakInfo.best} day(s)`);
  
  if (streakInfo.lastDate) {
    console.log(`Last Timer: ${streakInfo.lastDate}`);
    
    if (streakInfo.isActiveToday) {
      console.log(`🎯 You're on fire! Keep the streak going!`);
    } else {
      console.log(`💪 Start a timer today to continue your streak!`);
    }
  } else {
    console.log(`🚀 Start your first timer to begin tracking streaks!`);
  }
  
  const currentStreak = streakInfo.current;
  if (currentStreak >= 7) {
    console.log(`🏆 Amazing! You've been consistent for over a week!`);
  } else if (currentStreak >= 3) {
    console.log(`🔥 Great job! You're building a solid habit!`);
  } else if (currentStreak > 0) {
    console.log(`⭐ Good start! Keep it going to build momentum!`);
  }
  
  console.log();
}

function startInteractiveMode() {
  const interactiveCLI = new InteractiveCLI(beepin);
  interactiveCLI.start();
}

// Legacy function for backward compatibility
function beeper(timeInterval) {
  console.log('ℹ️  Using legacy single timer mode. Consider using the new syntax!');
  beepin([timeInterval]);
}

module.exports = { beepin, beeper };