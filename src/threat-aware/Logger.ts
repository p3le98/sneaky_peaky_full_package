import winston from 'winston';

export class Logger {
    private logger: winston.Logger;

    constructor(moduleName: string) {
        this.logger = winston.createLogger({
            level: 'info',
            format: winston.format.combine(
                winston.format.timestamp(),
                winston.format.json()
            ),
            defaultMeta: { module: moduleName },
            transports: [
                new winston.transports.File({ filename: 'threat-aware-error.log', level: 'error' }),
                new winston.transports.File({ filename: 'threat-aware-combined.log' }),
                new winston.transports.Console({
                    format: winston.format.combine(
                        winston.format.colorize(),
                        winston.format.simple()
                    )
                })
            ]
        });
    }

    public info(message: string, meta?: any) {
        this.logger.info(message, meta);
    }

    public error(message: string, error?: any) {
        this.logger.error(message, { error: error?.message || error });
    }

    public warn(message: string, meta?: any) {
        this.logger.warn(message, meta);
    }

    public debug(message: string, meta?: any) {
        this.logger.debug(message, meta);
    }
} 