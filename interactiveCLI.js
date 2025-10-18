const readline = require('readline');
const { AutoSuggestion } = require('./autoSuggestion');

class InteractiveCLI {
  constructor(beepinFunction) {
    this.autoSuggestion = new AutoSuggestion();
    this.rl = null;
    this.isActive = false;
    this.beepin = beepinFunction;
    this.lastCompletion = null;
  }

  start() {
    console.log(`
🔔 Beepin Interactive Mode
Type commands, press TAB to complete and see syntax, '?' for help, 'exit' to quit
`);

    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      prompt: 'beepin> ',
      completer: this.completer.bind(this),
      tabSize: 2
    });

    this.isActive = true;
    this.setupEventHandlers();
    this.showInitialHelp();
    this.rl.prompt();
  }

  setupEventHandlers() {
    this.rl.on('line', (input) => {
      this.handleCommand(input.trim());
    });

    this.rl.on('close', () => {
      console.log('\n👋 Goodbye!');
      process.exit(0);
    });

    this.rl.on('SIGINT', () => {
      console.log('\n\nPress Ctrl+C again or type "exit" to quit');
      this.rl.prompt();
    });
  }

  completer(line) {
    const trimmedLine = line.trim();
    
    // Get completion suggestion
    const completion = this.autoSuggestion.getInlineCompletion(trimmedLine);
    
    if (completion) {
      this.lastCompletion = completion;
      
      // Show the completion and syntax help
      setTimeout(() => {
        this.showCompletionHelp(completion);
      }, 50);
      
      // Return the completion for TAB functionality
      return [[completion.completion], line];
    }
    
    // If no completion found, show contextual help
    if (trimmedLine) {
      setTimeout(() => {
        const syntaxHelp = this.autoSuggestion.getSyntaxHelp(trimmedLine);
        if (syntaxHelp) {
          console.log('\n\x1b[2m' + syntaxHelp + '\x1b[0m');
          this.rl.prompt();
        }
      }, 50);
    }
    
    return [[], line];
  }

  showCompletionHelp(completion) {
    // Show completion suggestion with syntax
    console.log(`\n\x1b[2m💡 TAB to complete: "${completion.completion}"`);
    console.log(`   Syntax: ${completion.syntax}`);
    console.log(`   ${completion.description}\x1b[0m`);
    this.rl.prompt();
  }

  showInitialHelp() {
    console.log('\x1b[2m💡 Try typing: p, s, 5, pomodoro, l, h (press TAB after typing for completion)\x1b[0m');
  }

  handleCommand(input) {
    this.lastCompletion = null;
    
    if (!input) {
      this.rl.prompt();
      return;
    }

    // Handle special interactive commands
    switch (input.toLowerCase()) {
      case 'exit':
      case 'quit':
      case 'q':
        this.rl.close();
        return;

      case '?':
      case 'help':
        this.showInteractiveHelp();
        this.rl.prompt();
        return;

      case 'presets':
        this.showPresets();
        this.rl.prompt();
        return;

      case 'clear':
        console.clear();
        this.showInitialHelp();
        this.rl.prompt();
        return;
    }

    // If input ends with '?', show syntax help
    if (input.endsWith('?')) {
      const query = input.slice(0, -1).trim();
      const syntaxHelp = this.autoSuggestion.getSyntaxHelp(query);
      console.log('\n' + syntaxHelp);
      this.rl.prompt();
      return;
    }

    // Execute beepin command
    try {
      const args = input.split(/\s+/).filter(arg => arg.length > 0);
      this.beepin(args);
    } catch (error) {
      console.error('❌ Error:', error.message);
    }

    setTimeout(() => {
      this.rl.prompt();
    }, 100);
  }

  showPresets() {
    console.log(`
🎯 Available Presets:
  pomodoro  - 25m focus, 5m break
  longpom   - Full pomodoro cycle with long break
  workout   - 5m warmup, 20m workout, 10m cooldown
  cooking   - Parallel pasta and sauce timers
  tea       - 3 minute tea timer
  coffee    - 4 minute coffee timer

Usage: beepin <preset-name>
Example: beepin pomodoro
`);
  }

  showInteractiveHelp() {
    console.log(`
🔔 Interactive Beepin Commands:

Timer Commands:
  5m                    - Start 5 minute timer
  p 10m pasta 8m sauce  - Parallel timers
  s 5m work 15m break   - Sequential timers
  pomodoro             - Use pomodoro preset

Management:
  l                    - List active timers
  x                    - Cancel all timers
  x 2                  - Cancel timer ID 2
  pp 1                 - Pause timer 1
  r 1                  - Resume timer 1

Interactive Features:
  TAB                  - Auto-complete current input
  <command>?           - Show suggestions for command
  suggest              - Show all available suggestions
  presets              - Show preset commands
  clear                - Clear screen
  exit                 - Quit interactive mode

Tips:
  - Type partial commands and press TAB to complete
  - Add '?' after any input to see suggestions
  - Use short commands: 'p' for parallel, 'l' for list, 'x' for cancel
`);
  }

  stop() {
    if (this.rl && this.isActive) {
      this.rl.close();
      this.isActive = false;
    }
  }
}

module.exports = { InteractiveCLI };