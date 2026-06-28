// ---------------- Message ----------------

class Message {

    constructor(
        private readonly offset: number,
        private readonly payload: string,
        private readonly timestamp: Date = new Date()
    ) {}

    getOffset(): number {
        return this.offset;
    }

    getPayload(): string {
        return this.payload;
    }
}

// ---------------- Topic ----------------

class Topic {

    private messages: Message[] = [];
    private nextOffset = 0;

    constructor(
        private readonly name: string
    ) {}

    getName(): string {
        return this.name;
    }

    publish(payload: string): void {

        this.messages.push(
            new Message(
                this.nextOffset++,
                payload
            )
        );
    }

    getMessagesFrom(offset: number): Message[] {

        return this.messages.filter(
            m => m.getOffset() >= offset
        );
    }
}

// ---------------- Offset Manager ----------------

class OffsetManager {

    // topic -> group -> offset

    private offsets =
        new Map<
            string,
            Map<string, number>
        >();

    getOffset(
        topic: string,
        group: string
    ): number {

        if (!this.offsets.has(topic)) {
            this.offsets.set(
                topic,
                new Map()
            );
        }

        const groupMap =
            this.offsets.get(topic)!;

        return groupMap.get(group) ?? 0;
    }

    commitOffset(
        topic: string,
        group: string,
        offset: number
    ): void {

        if (!this.offsets.has(topic)) {
            this.offsets.set(
                topic,
                new Map()
            );
        }

        this.offsets
            .get(topic)!
            .set(group, offset);
    }
}

// ---------------- Consumer ----------------

interface Consumer {

    process(message: Message): void;
}

// ---------------- Consumer Group ----------------

class ConsumerGroup {

    private consumers: Consumer[] = [];

    private nextConsumer = 0;

    constructor(
        private readonly groupId: string
    ) {}

    getId(): string {
        return this.groupId;
    }

    addConsumer(
        consumer: Consumer
    ) {

        this.consumers.push(
            consumer
        );
    }

    consume(messages: Message[]) {

        if (this.consumers.length === 0)
            return;

        // Round Robin

        for (const message of messages) {

            const consumer =
                this.consumers[
                    this.nextConsumer
                ];

            try {

                consumer.process(message);

            } catch {

                console.log(
                    "Processing failed"
                );
            }

            this.nextConsumer =
                (this.nextConsumer + 1)
                %
                this.consumers.length;
        }
    }
}

// ---------------- Broker ----------------

class MessageBroker {

    private topics =
        new Map<string, Topic>();

    private groups =
        new Map<string, ConsumerGroup>();

    private offsetManager =
        new OffsetManager();

    createTopic(
        name: string
    ) {

        this.topics.set(
            name,
            new Topic(name)
        );
    }

    registerConsumerGroup(
        group: ConsumerGroup
    ) {

        this.groups.set(
            group.getId(),
            group
        );
    }

    publish(
        topic: string,
        payload: string
    ) {

        this.topics
            .get(topic)!
            .publish(payload);
    }

    poll(
        topicName: string,
        groupId: string
    ) {

        const topic =
            this.topics.get(topicName)!;

        const group =
            this.groups.get(groupId)!;

        const offset =
            this.offsetManager.getOffset(
                topicName,
                groupId
            );

        const messages =
            topic.getMessagesFrom(offset);

        group.consume(messages);

        if (messages.length > 0) {

            const last =
                messages[
                    messages.length - 1
                ];

            this.offsetManager.commitOffset(
                topicName,
                groupId,
                last.getOffset() + 1
            );
        }
    }
}

// ---------------- Publisher ----------------

class Publisher {

    constructor(
        private broker: MessageBroker
    ) {}

    publish(
        topic: string,
        payload: string
    ) {

        this.broker.publish(
            topic,
            payload
        );
    }
}

// ---------------- Consumers ----------------

class EmailConsumer
implements Consumer {

    process(message: Message): void {

        console.log(
            "Email :",
            message.getPayload()
        );
    }
}

class AnalyticsConsumer
implements Consumer {

    process(message: Message): void {

        console.log(
            "Analytics :",
            message.getPayload()
        );
    }
}

// ---------------- Client ----------------

const broker =
    new MessageBroker();

broker.createTopic("Orders");

const group =
    new ConsumerGroup("Group-1");

group.addConsumer(
    new EmailConsumer()
);

group.addConsumer(
    new AnalyticsConsumer()
);

broker.registerConsumerGroup(group);

const publisher =
    new Publisher(broker);

publisher.publish(
    "Orders",
    "Order Created"
);

publisher.publish(
    "Orders",
    "Order Paid"
);

publisher.publish(
    "Orders",
    "Order Delivered"
);

// Consumer Group polls

broker.poll(
    "Orders",
    "Group-1"
);
