const readline = require('readline');

class AutoSuggestion {
  constructor() {
    this.commands = {
      // Basic commands with their syntax
      'h': { syntax: 'h', description: 'Show help' },
      'help': { syntax: 'help', description: 'Show help' },
      'l': { syntax: 'l', description: 'List active timers' },
      'list': { syntax: 'list', description: 'List active timers' },
      'ls': { syntax: 'ls', description: 'List active timers' },
      't': { syntax: 't [notification]', description: 'Test notifications' },
      'test': { syntax: 'test [notification]', description: 'Test notifications' },
      'x': { syntax: 'x [timer-id]', description: 'Cancel timer(s)' },
      'cancel': { syntax: 'cancel [timer-id]', description: 'Cancel timer(s)' },
      'pp': { syntax: 'pp <timer-id>', description: 'Pause timer' },
      'pause': { syntax: 'pause <timer-id>', description: 'Pause timer' },
      'r': { syntax: 'r <timer-id>', description: 'Resume timer' },
      'resume': { syntax: 'resume <timer-id>', description: 'Resume timer' },
      
      // Mode commands
      'p': { syntax: 'p <time1> [name1] <time2> [name2] ...', description: 'Parallel timers' },
      'par': { syntax: 'par <time1> [name1] <time2> [name2] ...', description: 'Parallel timers' },
      'parallel': { syntax: 'parallel <time1> [name1] <time2> [name2] ...', description: 'Parallel timers' },
      's': { syntax: 's <time1> [name1] <time2> [name2] ...', description: 'Sequential timers' },
      'seq': { syntax: 'seq <time1> [name1] <time2> [name2] ...', description: 'Sequential timers' },
      'sequential': { syntax: 'sequential <time1> [name1] <time2> [name2] ...', description: 'Sequential timers' },
    };
    
    this.presets = {
      'pomodoro': { syntax: 'pomodoro', description: '25m focus + 5m break' },
      'pom': { syntax: 'pom', description: '25m focus + 5m break' },
      'longpom': { syntax: 'longpom', description: 'Full pomodoro cycle with long break' },
      'workout': { syntax: 'workout', description: '5m warmup + 20m workout + 10m cooldown' },
      'cooking': { syntax: 'cooking', description: '12m pasta + 8m sauce (parallel)' },
      'tea': { syntax: 'tea', description: '3 minute tea timer' },
      'coffee': { syntax: 'coffee', description: '4 minute coffee timer' }
    };
    
    this.timeUnits = ['s', 'm', 'h', 'd'];
    
    this.commonTimers = [
      '1s', '5s', '10s', '15s', '30s', '45s',
      '1m', '2m', '5m', '10m', '15m', '20m', '25m', '30m', '45m',
      '1h', '2h', '3h', '4h', '6h', '8h', '12h',
      '1d', '2d', '3d', '7d'
    ];
    
    this.timerNames = [
      'work', 'focus', 'break', 'pause', 'rest',
      'workout', 'exercise', 'cardio', 'warmup', 'cooldown',
      'cooking', 'pasta', 'rice', 'eggs', 'sauce', 'tea', 'coffee',
      'meeting', 'call', 'presentation', 'study', 'reading',
      'meditation', 'stretching', 'walk'
    ];

    this.flags = {
      '-m': { syntax: '-m <message>', description: 'Custom completion message' },
      '--message': { syntax: '--message <message>', description: 'Custom completion message' },
      '-s': { syntax: '-s', description: 'Silent mode' },
      '-q': { syntax: '-q', description: 'Quiet mode' },
      '--silent': { syntax: '--silent', description: 'Silent mode' },
      '-n': { syntax: '-n', description: 'No notifications' },
      '--no-notifications': { syntax: '--no-notifications', description: 'Disable notifications' }
    };
  }

  // Get the best completion suggestion for inline display
  getInlineCompletion(input) {
    const trimmedInput = input.trim();
    if (!trimmedInput) return null;

    const parts = trimmedInput.split(/\s+/);
    const lastPart = parts[parts.length - 1];
    
    // For single word, try to complete command or preset
    if (parts.length === 1) {
      return this.getCommandCompletion(trimmedInput) || this.getPresetCompletion(trimmedInput);
    }
    
    // For time completion (numbers without units)
    if (/^\d+$/.test(lastPart)) {
      return this.getTimeCompletion(lastPart);
    }
    
    // For timer name completion
    const context = this.analyzeContext(parts);
    if (context === 'timer-name') {
      return this.getTimerNameCompletion(lastPart);
    }
    
    return null;
  }

  getCommandCompletion(input) {
    const matches = Object.keys(this.commands).filter(cmd => 
      cmd.startsWith(input.toLowerCase()) && cmd !== input.toLowerCase()
    );
    
    if (matches.length > 0) {
      // Return the shortest match for better UX
      const bestMatch = matches.sort((a, b) => a.length - b.length)[0];
      return {
        completion: bestMatch,
        syntax: this.commands[bestMatch].syntax,
        description: this.commands[bestMatch].description
      };
    }
    
    return null;
  }

  getPresetCompletion(input) {
    const matches = Object.keys(this.presets).filter(preset => 
      preset.startsWith(input.toLowerCase()) && preset !== input.toLowerCase()
    );
    
    if (matches.length > 0) {
      const bestMatch = matches[0];
      return {
        completion: bestMatch,
        syntax: this.presets[bestMatch].syntax,
        description: this.presets[bestMatch].description
      };
    }
    
    return null;
  }

  getTimeCompletion(input) {
    // For numbers, suggest the most common unit (minutes)
    if (/^\d+$/.test(input)) {
      return {
        completion: input + 'm',
        syntax: `<number><unit> where unit: s(sec) m(min) h(hour) d(day)`,
        description: `${input} minutes timer`
      };
    }
    
    return null;
  }

  getTimerNameCompletion(input) {
    const matches = this.timerNames.filter(name => 
      name.startsWith(input.toLowerCase()) && name !== input.toLowerCase()
    );
    
    if (matches.length > 0) {
      const bestMatch = matches[0];
      return {
        completion: bestMatch,
        syntax: '[timer-name]',
        description: `Timer named "${bestMatch}"`
      };
    }
    
    return null;
  }

  analyzeContext(parts) {
    if (parts.length <= 1) return 'command';
    
    const firstPart = parts[0].toLowerCase();
    
    // Check if it's a command that expects timer sequences
    if (['p', 'par', 'parallel', 's', 'seq', 'sequential'].includes(firstPart)) {
      const lastPart = parts[parts.length - 1];
      const prevPart = parts.length > 1 ? parts[parts.length - 2] : '';
      
      // If previous part was a time, expect a timer name
      if (this.isTimeFormat(prevPart)) {
        return 'timer-name';
      }
      
      return 'timer-sequence';
    }
    
    return 'general';
  }

  isTimeFormat(str) {
    return /^\d+[smhd]$/.test(str);
  }

  // Get syntax help for current context
  getSyntaxHelp(input) {
    const trimmedInput = input.trim();
    if (!trimmedInput) {
      return '💡 Try: 5m (timer), p (parallel), s (sequential), pomodoro (preset), l (list), h (help)';
    }

    const parts = trimmedInput.split(/\s+/);
    const firstPart = parts[0].toLowerCase();
    
    // Show syntax for commands
    if (this.commands[firstPart]) {
      return `💡 Syntax: ${this.commands[firstPart].syntax}`;
    }
    
    // Show syntax for presets
    if (this.presets[firstPart]) {
      return `💡 ${this.presets[firstPart].description}`;
    }
    
    // For time patterns
    if (/^\d+[smhd]?$/.test(firstPart)) {
      if (parts.length === 1) {
        return '💡 Add timer name: 5m work, 25m focus, 10m break';
      } else {
        return '💡 Add more timers: 5m work 15m break, or flags: -m "message"';
      }
    }
    
    return '💡 Type ? for help, TAB to complete';
  }
}

module.exports = { AutoSuggestion };