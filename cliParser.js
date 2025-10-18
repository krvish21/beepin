class CLIParser {
  constructor() {
    this.commands = {
      sequential: ['seq', 'sequence', 'chain', 's'],
      parallel: ['par', 'parallel', 'multi', 'p'],
      list: ['list', 'ls', 'status', 'l'],
      cancel: ['cancel', 'stop', 'kill', 'x'],
      pause: ['pause', 'pp'],
      resume: ['resume', 'continue', 'r'],
      test: ['test', 't'],
      interactive: ['interactive', 'i'],
      stats: ['stats', 'analytics', 'a'],
      report: ['report', 'weekly', 'monthly'],
      export: ['export', 'csv'],
      streak: ['streak'],
      help: ['help', '-h', '--help', 'h']
    };
    
    // Short flag aliases
    this.flagAliases = {
      '-m': '--message',
      '-s': '--silent',
      '-q': '--silent',        // quiet mode
      '-n': '--no-notifications',
      '-ns': '--no-notification-sound'
    };

    // Preset definitions
    this.presets = {
      'pomodoro': ['25m', 'focus', '5m', 'break'],
      'pom': ['25m', 'focus', '5m', 'break'],
      'longpom': ['25m', 'focus', '5m', 'break', '25m', 'focus', '15m', 'longbreak'],
      'workout': ['s', '5m', 'warmup', '20m', 'workout', '10m', 'cooldown'],
      'cooking': ['p', '12m', 'pasta', '8m', 'sauce'],
      'tea': ['3m', 'tea'],
      'coffee': ['4m', 'coffee']
    };
  }

  parse(args) {
    if (args.length === 0) {
      return { command: 'interactive' }; // Default to interactive mode
    }

    const firstArg = args[0].toLowerCase();
    
    // Check for presets first
    if (this.presets[firstArg]) {
      return this.parsePreset(firstArg);
    }
    
    // Check for command keywords
    for (const [command, aliases] of Object.entries(this.commands)) {
      if (aliases.includes(firstArg)) {
        return this.parseCommand(command, args.slice(1));
      }
    }

    // If no command keyword, treat as single timer or timer sequence
    return this.parseTimers(args);
  }

  parsePreset(presetName) {
    const presetArgs = this.presets[presetName];
    return this.parseTimers(presetArgs);
  }

  parseCommand(command, args) {
    switch (command) {
      case 'sequential':
        return this.parseSequentialTimers(args);
      case 'parallel':
        return this.parseParallelTimers(args);
      case 'list':
        return { command: 'list' };
      case 'cancel':
        return { command: 'cancel', timerId: args[0] ? parseInt(args[0]) : 'all' };
      case 'pause':
        return { command: 'pause', timerId: parseInt(args[0]) };
      case 'resume':
        return { command: 'resume', timerId: parseInt(args[0]) };
      case 'test':
        return { command: 'test', testType: args[0] || 'notification' };
      case 'interactive':
        return { command: 'interactive' };
      case 'stats':
        return { command: 'stats', args: args };
      case 'report':
        return { command: 'report', reportType: args[0] || 'weekly' };
      case 'export':
        return { command: 'export', filename: args[0] || null };
      case 'streak':
        return { command: 'streak' };
      case 'help':
        return { command: 'help' };
      default:
        return { command: 'help' };
    }
  }

  parseTimers(args) {
    const timers = [];
    let i = 0;

    while (i < args.length) {
      const timerData = this.parseTimerDefinition(args, i);
      if (timerData.timer) {
        timers.push(timerData.timer);
        i = timerData.nextIndex;
      } else {
        break;
      }
    }

    if (timers.length === 0) {
      return { command: 'help' };
    }

    if (timers.length === 1) {
      return { command: 'single', timer: timers[0] };
    }

    return { command: 'sequential', timers };
  }

  parseSequentialTimers(args) {
    const timers = [];
    let i = 0;

    while (i < args.length) {
      const timerData = this.parseTimerDefinition(args, i);
      if (timerData.timer) {
        timers.push(timerData.timer);
        i = timerData.nextIndex;
      } else {
        break;
      }
    }

    return { command: 'sequential', timers };
  }

  parseParallelTimers(args) {
    const timers = [];
    let i = 0;

    while (i < args.length) {
      const timerData = this.parseTimerDefinition(args, i);
      if (timerData.timer) {
        timers.push(timerData.timer);
        i = timerData.nextIndex;
      } else {
        break;
      }
    }

    return { command: 'parallel', timers };
  }

  parseTimerDefinition(args, startIndex) {
    if (startIndex >= args.length) {
      return { timer: null, nextIndex: startIndex };
    }

    const timeArg = args[startIndex];
    if (!this.isValidTimeFormat(timeArg)) {
      return { timer: null, nextIndex: startIndex };
    }

    const timer = {
      time: timeArg,
      name: null,
      options: {}
    };

    let i = startIndex + 1;

    // Check for optional name (next non-flag argument that's not a time)
    if (i < args.length && !args[i].startsWith('-') && !this.isValidTimeFormat(args[i])) {
      timer.name = args[i];
      i++;
    }

    // Parse flags with aliases support
    while (i < args.length && args[i].startsWith('-')) {
      let flag = args[i];
      
      // Convert aliases to full flag names
      if (this.flagAliases[flag]) {
        flag = this.flagAliases[flag];
      }
      
      switch (flag) {
        case '--message':
          if (i + 1 < args.length) {
            timer.options.message = args[i + 1];
            i += 2;
          } else {
            i++;
          }
          break;
        case '--silent':
          timer.options.silent = true;
          i++;
          break;
        case '--sound':
          if (i + 1 < args.length) {
            timer.options.sound = args[i + 1];
            i += 2;
          } else {
            i++;
          }
          break;
        case '--no-notifications':
          timer.options.notifications = false;
          i++;
          break;
        case '--notification-sound':
          timer.options.notificationSound = true;
          i++;
          break;
        case '--no-notification-sound':
          timer.options.notificationSound = false;
          i++;
          break;
        default:
          i++;
          break;
      }
    }

    return { timer, nextIndex: i };
  }

  isValidTimeFormat(str) {
    return /^\d+[smhd]$/.test(str);
  }

  showHelp() {
    console.log(`
🔔 Beepin - Advanced Timer Tool with Analytics

Quick Usage:
  beepin                           # Interactive mode
  beepin 5m                        # 5 minute timer
  beepin 25m work 5m break         # Sequential timers
  beepin p 10m pasta 8m toast      # Parallel timers
  beepin i                         # Interactive mode

Presets:
  beepin pomodoro                  # 25m focus + 5m break
  beepin workout                   # Warmup + workout + cooldown
  beepin tea                       # 3 minute tea timer
  beepin coffee                    # 4 minute coffee timer

Timer Management:
  beepin l          # List active timers (list/ls/status)
  beepin x          # Cancel all timers (cancel/stop/kill)
  beepin x 2        # Cancel timer ID 2
  beepin pp 1       # Pause timer 1
  beepin r 1        # Resume timer 1
  beepin t          # Test notifications

Analytics & Reports:
  beepin a          # Show analytics dashboard (stats/analytics)
  beepin report     # Weekly productivity report
  beepin monthly    # Monthly productivity report
  beepin streak     # View timer streak information
  beepin export     # Export history to CSV
  beepin csv        # Export to CSV (alias)

Timer Format: <number><unit>
  Units: s(seconds), m(minutes), h(hours), d(days)
  
Quick Examples:
  beepin 10s coffee -m "Ready!"    # Custom message (-m)
  beepin 25m -q                    # Quiet mode (-q or -s)
  beepin p 5m eggs 7m toast -n     # No notifications (-n)
  
Common Patterns:
  # Pomodoro Technique
  beepin 25m focus 5m break 25m focus 15m "long break"
  
  # Parallel Cooking
  beepin p 12m pasta 8m sauce 10m salad
  
  # Sequential Workout  
  beepin s 5m warmup 20m cardio 10m cooldown

Interactive Mode Features:
  - TAB completion for all commands and times
  - Smart suggestions with context help
  - Built-in presets and timer names
  - Type 'beepin' alone to enter interactive mode
  - Press '?' after any command for help

Analytics Features:
  📊 Automatic tracking of all timer sessions
  📈 Completion rates and productivity metrics
  🔥 Daily streak tracking and motivation
  📂 Category-based analysis (work, exercise, etc.)
  📅 Weekly and monthly progress reports
  💾 CSV export for external analysis
  🎯 Smart categorization of timer names

Timer Options:
  -m, --message <text>       Custom completion message
  -s, -q, --silent         Silent mode (no sound)
  -n, --no-notifications   Disable desktop notifications
  -ns, --no-notify-sound   Disable notification sound only

All Commands:
  i, interactive    Interactive mode with autosuggestions
  l, ls, list       List all active timers
  x, cancel [id]    Cancel timer(s)
  pp, pause <id>    Pause timer
  r, resume <id>    Resume timer
  p, par            Parallel timer mode
  s, seq            Sequential timer mode
  a, stats          Analytics dashboard
  report            Weekly report
  monthly           Monthly report
  streak            Streak information
  export, csv       Export to CSV
  t, test           Test notifications
  h, help           Show this help

Examples with Analytics:
  beepin 25m "Deep Work" -m "Great focus session!"
  beepin p 10m "Coffee Break" 45m "Meeting Prep"
  beepin pomodoro           # Tracked as work category
  beepin a                  # View your productivity stats
  beepin streak             # Check your consistency
  beepin export mydata.csv  # Export your timer history
    `);
  }
}

module.exports = { CLIParser };