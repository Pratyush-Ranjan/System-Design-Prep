class Message {

    constructor(
        private readonly payload: string,
        private readonly timestamp: Date = new Date()
    ) {}

    getPayload(): string {
        return this.payload;
    }

    getTimestamp(): Date {
        return this.timestamp;
    }
}

interface Subscriber {

    receive(
        topicName: string,
        message: Message
    ): void;
}

class Topic {

    private subscribers: Set<Subscriber> = new Set();

    constructor(
        private readonly name: string
    ) {}

    getName(): string {
        return this.name;
    }

    addSubscriber(
        subscriber: Subscriber
    ): void {

        this.subscribers.add(subscriber);
    }

    removeSubscriber(
        subscriber: Subscriber
    ): void {

        this.subscribers.delete(subscriber);
    }

    dispatch(
        message: Message
    ): void {

        // Messages are delivered in FIFO order.
        // In production, dispatch can be done through
        // an internal queue + worker threads while
        // preserving ordering.

        for (const subscriber of this.subscribers) {

            try {

                subscriber.receive(
                    this.name,
                    message
                );

            } catch (error) {

                console.log(
                    `Delivery failed for subscriber on topic ${this.name}`
                );

                // Fire-and-forget:
                // Ignore failure and continue.
            }
        }
    }
}

class MessageBroker {

    private topics:
        Map<string, Topic> = new Map();

    createTopic(
        topicName: string
    ): void {

        if (this.topics.has(topicName)) {

            console.log(
                "Topic already exists"
            );
            return;
        }

        this.topics.set(
            topicName,
            new Topic(topicName)
        );
    }

    deleteTopic(
        topicName: string
    ): void {

        if (!this.topics.delete(topicName)) {

            console.log(
                "Topic doesn't exist"
            );
        }
    }

    subscribe(
        topicName: string,
        subscriber: Subscriber
    ): void {

        const topic =
            this.topics.get(topicName);

        if (!topic) {

            console.log(
                "Topic doesn't exist"
            );
            return;
        }

        topic.addSubscriber(subscriber);
    }

    unsubscribe(
        topicName: string,
        subscriber: Subscriber
    ): void {

        const topic =
            this.topics.get(topicName);

        if (!topic) {

            console.log(
                "Topic doesn't exist"
            );
            return;
        }

        topic.removeSubscriber(
            subscriber
        );
    }

    publish(
        topicName: string,
        payload: string
    ): void {

        const topic =
            this.topics.get(topicName);

        if (!topic) {

            console.log(
                "Topic doesn't exist"
            );
            return;
        }

        const message =
            new Message(payload);

        topic.dispatch(message);
    }
}

class Publisher {

    constructor(
        private readonly id: string,
        private readonly broker: MessageBroker
    ) {}

    publish(
        topicName: string,
        payload: string
    ): void {

        console.log(
            `Publisher ${this.id} published`
        );

        this.broker.publish(
            topicName,
            payload
        );
    }
}

class EmailSubscriber
implements Subscriber {

    constructor(
        private readonly name: string
    ) {}

    receive(
        topicName: string,
        message: Message
    ): void {

        console.log(
            `[Email-${this.name}] ${topicName} : ${message.getPayload()}`
        );
    }
}

class AnalyticsSubscriber
implements Subscriber {

    receive(
        topicName: string,
        message: Message
    ): void {

        console.log(
            `[Analytics] ${topicName} : ${message.getPayload()}`
        );
    }
}

class LoggingSubscriber
implements Subscriber {

    receive(
        topicName: string,
        message: Message
    ): void {

        console.log(
            `[Logger] ${topicName} : ${message.getPayload()}`
        );
    }
}

copyonwritearraylist - for subscribe/unsubscribe
