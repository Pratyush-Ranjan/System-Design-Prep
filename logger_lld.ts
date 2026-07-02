enum LogLevel {
    DEBUG,
    INFO,
    WARN,
    ERROR,
}

class LogMessage {

    constructor(
        private level: LogLevel,
        private message: string,
        private timestamp: Date,
    ) {}

    getLogLevel(): LogLevel {
        return this.level;
    }

    getMessage(): string {
        return this.message;
    }

    getTime(): Date {
        return this.timestamp;
    }
}

interface Formatter {
    format(logMessage: LogMessage): string;
}

class TextFormatter implements Formatter {

    format(logMessage: LogMessage): string {

        return `${LogLevel[logMessage.getLogLevel()]} - ${logMessage.getMessage()} - ${logMessage.getTime().toISOString()}`;
    }
}

class JsonFormatter implements Formatter {

    format(logMessage: LogMessage): string {

        return JSON.stringify({
            level: LogLevel[logMessage.getLogLevel()],
            message: logMessage.getMessage(),
            timestamp: logMessage.getTime(),
        });
    }
}

interface Appender {

    append(logMessage: LogMessage): void;
}

class ConsoleAppender implements Appender {

    constructor(
        private formatter: Formatter,
    ) {}

    append(logMessage: LogMessage): void {

        console.log(this.formatter.format(logMessage));
    }
}

class FileAppender implements Appender {

    constructor(
        private formatter: Formatter,
    ) {}

    append(logMessage: LogMessage): void {

        const formatted = this.formatter.format(logMessage);

        // fs.appendFileSync(...)
        console.log("Writing to file:", formatted);
    }
}

class LogDispatcher {

    private queue: LogMessage[] = [];

    constructor(
        private levelObservers: Map<LogLevel, Appender[]>,
    ) {

        this.startDispatcher();
    }

    dispatch(logMessage: LogMessage): void {

        this.queue.push(logMessage);
    }

    private startDispatcher(): void {

        setInterval(() => {

            while (this.queue.length > 0) {

                const logMessage = this.queue.shift()!;

                const appenders =
                    this.levelObservers.get(logMessage.getLogLevel()) ?? [];

                for (const appender of appenders) {

                    appender.append(logMessage);
                }
            }

        }, 100);
    }
}

class Logger {

    private static readonly instance = new Logger();

    private levelObservers =
        new Map<LogLevel, Appender[]>();

    private dispatcher =
        new LogDispatcher(this.levelObservers);

    private constructor() {}

    public static getInstance(): Logger {

        return Logger.instance;
    }

    public addAppender(
        level: LogLevel,
        appender: Appender,
    ): void {

        const appenders =
            this.levelObservers.get(level) ?? [];

        appenders.push(appender);

        this.levelObservers.set(level, appenders);
    }

    private log(
        level: LogLevel,
        message: string,
    ): void {

        const logMessage = new LogMessage(
            level,
            message,
            new Date(),
        );

        this.dispatcher.dispatch(logMessage);
    }

    public debug(message: string): void {

        this.log(LogLevel.DEBUG, message);
    }

    public info(message: string): void {

        this.log(LogLevel.INFO, message);
    }

    public warn(message: string): void {

        this.log(LogLevel.WARN, message);
    }

    public error(message: string): void {

        this.log(LogLevel.ERROR, message);
    }
}

Logger
|- LogInstance (singleton)
|- AppenderMap (map<loglevel, appender[]>, observer)
|- LogDispatcher (message queue to make it async)
|- LogMessage
|_ LogLevel

Appender (startegy)
|- ConsoleAppend (Formatter)
|_ FileAppend (Formatter)

Formatter (strategy)
|- jsonformat
|_ textformat
