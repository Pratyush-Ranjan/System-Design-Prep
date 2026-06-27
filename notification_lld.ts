enum ChannelType {
    EMAIL = "EMAIL",
    SMS = "SMS",
    PUSH = "PUSH"
}

enum NotificationStatus {
    PENDING,
    PROCESSING,
    SENT,
    FAILED
}

class Notification {

    private status = NotificationStatus.PENDING;

    constructor(
        private readonly recipient: User,
        private readonly body: string,
        private readonly subject?: string,
        private readonly channel?: ChannelType
    ) {}

    getRecipient(): User {
        return this.recipient;
    }

    getBody(): string {
        return this.body;
    }

    getSubject(): string | undefined {
        return this.subject;
    }

    getChannel(): ChannelType | undefined {
        return this.channel;
    }

    setStatus(status: NotificationStatus): void {
        this.status = status;
    }

    getStatus(): NotificationStatus {
        return this.status;
    }
}


interface NotificationChannel {
    send(notification: Notification): boolean;
}

class EmailChannel implements NotificationChannel {

    send(notification: Notification): boolean {

        console.log(
            `EMAIL sent to ${notification.getRecipient().getEmail()}`
        );

        return true;
    }
}

class SMSChannel implements NotificationChannel {

    send(notification: Notification): boolean {

        console.log(
            `SMS sent to ${notification.getRecipient().getPhone()}`
        );

        return true;
    }
}

class PushChannel implements NotificationChannel {

    send(notification: Notification): boolean {

        console.log(
            `PUSH sent to ${notification.getRecipient().getDeviceToken()}`
        );

        return true;
    }
}

class ChannelFactory {

    getChannel(type: ChannelType): NotificationChannel {

        switch (type) {

            case ChannelType.EMAIL:
                return new EmailChannel();

            case ChannelType.SMS:
                return new SMSChannel();

            case ChannelType.PUSH:
                return new PushChannel();
        }
    }
}

class RetryPolicy {

    constructor(
        private readonly maxRetries: number
    ) {}

    execute(operation: () => boolean): boolean {

        for (let i = 0; i <= this.maxRetries; i++) {

            if (operation()) {
                return true;
            }
        }

        return false;
    }
}

class NotificationPreference {
    constructor(
        private readonly channels: ChannelType[]
    ) {}

    getChannels(): ChannelType[] {
        return this.channels;
    }
}

class User {
    constructor(
        private readonly id: string,
        private readonly email?: string,
        private readonly phone?: string,
        private readonly deviceToken?: string,
        private readonly preference?: NotificationPreference
    ) {}

    getEmail(): string | undefined {
        return this.email;
    }

    getPhone(): string | undefined {
        return this.phone;
    }

    getDeviceToken(): string | undefined {
        return this.deviceToken;
    }

    getPreference(): NotificationPreference | undefined {
        return this.preference;
    }
}

interface ChannelSelectionStrategy {

    getChannels(
        notification: Notification
    ): ChannelType[];
}

class UserPreferenceStrategy
    implements ChannelSelectionStrategy {

    getChannels(
        notification: Notification
    ): ChannelType[] {

        // Notification explicitly specifies channel
        if (notification.getChannel()) {
            return [notification.getChannel()!];
        }

        const user =
            notification.getRecipient();

        // User preference
        if (user.getPreference()) {
            return user
                .getPreference()!
                .getChannels();
        }

        // Default
        return [ChannelType.EMAIL];
    }
}

class NotificationDispatcher {

    constructor(
        private readonly retryPolicy: RetryPolicy
    ) {}

    dispatch(
        notification: Notification,
        channel: NotificationChannel
    ): void {

        // In production this will submit
        // to a Thread Pool / Kafka / RabbitMQ.

        notification.setStatus(
            NotificationStatus.PROCESSING
        );

        const success =
            this.retryPolicy.execute(
                () => channel.send(notification)
            );

        if (success) {
            notification.setStatus(
                NotificationStatus.SENT
            );
        } else {
            notification.setStatus(
                NotificationStatus.FAILED
            );
        }
    }
}

class NotificationService {

    constructor(
        private readonly selectionStrategy: ChannelSelectionStrategy,
        private readonly dispatcher: NotificationDispatcher,
        private readonly factory: ChannelFactory
    ) {}

    send(
        notification: Notification
    ): void {

        const channels =
            this.selectionStrategy.getChannels(
                notification
            );

        for (const type of channels) {

            const channel =
                this.factory.getChannel(type);

            this.dispatcher.dispatch(
                notification,
                channel
            );
        }
    }
}

notificationService.send(notification);
