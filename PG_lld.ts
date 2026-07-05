enum PaymentMethod {
    CREDIT_CARD,
    PAYPAL,
    UPI,
}

enum PaymentStatus {
    CREATED,
    PROCESSING,
    SUCCESS,
    FAILED,
}

class User {

    constructor(
        public id: string,
        public name: string,
        public email: string,
    ) {}
}

class Merchant {

    constructor(
        public id: string,
        public name: string,
    ) {}
}

class Payment {

    constructor(
        public id: string,
        public customer: User,
        public merchant: Merchant,
        public amount: number,
        public paymentMethod: PaymentMethod,
        public status: PaymentStatus,
        public retryCount: number = 0,
    ) {}
}

interface PaymentProcessor {

    process(
        payment: Payment,
    ): boolean;
}

class CreditCardProcessor
implements PaymentProcessor {

    process(payment: Payment): boolean {

        // call card gateway

        return true;
    }
}

class PaypalProcessor
implements PaymentProcessor {

    process(payment: Payment): boolean {

        // call paypal

        return true;
    }
}

class UPIProcessor
implements PaymentProcessor {

    process(payment: Payment): boolean {

        // call upi gateway

        return true;
    }
}

class PaymentProcessorFactory {

    public registry =
        new Map<
            PaymentMethod,
            PaymentProcessor
        >();

    constructor() {

        this.registry.set(
            PaymentMethod.CREDIT_CARD,
            new CreditCardProcessor(),
        );

        this.registry.set(
            PaymentMethod.PAYPAL,
            new PaypalProcessor(),
        );

        this.registry.set(
            PaymentMethod.UPI,
            new UPIProcessor(),
        );
    }

    getProcessor(
        method: PaymentMethod,
    ): PaymentProcessor {

        return this.registry.get(method)!;
    }
}

class RetryService {

    public MAX_RETRY = 3;

    shouldRetry(
        payment: Payment,
    ): boolean {

        return (
            payment.retryCount <
            this.MAX_RETRY
        );
    }
}

class NotificationService {

    notifyCustomer(
        payment: Payment,
    ) {

        // email / sms
    }

    notifyMerchant(
        payment: Payment,
    ) {

        // callback / webhook
    }

    notifyAll(
        payment: Payment,
    ) {

        this.notifyCustomer(payment);

        this.notifyMerchant(payment);
    }
}

class PaymentService {

    public paymentMap =
        new Map<string, Payment>();

    constructor(
        private factory: PaymentProcessorFactory,
        private retryService: RetryService,
        private notificationService: NotificationService,
    ) {}

    createPayment(
        payment: Payment,
    ) {

        this.paymentMap.set(
            payment.id,
            payment,
        );
    }

    processPayment(
        paymentId: string,
    ) {

        const payment =
            this.paymentMap.get(paymentId);

        if (!payment) {
            throw new Error(
                "Payment not found",
            );
        }

        payment.status =
            PaymentStatus.PROCESSING;

        const processor =
            this.factory.getProcessor(
                payment.paymentMethod,
            );

        while (
            this.retryService.shouldRetry(
                payment,
            )
        ) {

            const success =
                processor.process(
                    payment,
                );

            if (success) {

                payment.status =
                    PaymentStatus.SUCCESS;

                this.notificationService.notifyAll(
                    payment,
                );

                return;
            }

            payment.retryCount++;
        }

        payment.status =
            PaymentStatus.FAILED;

        this.notificationService.notifyAll(
            payment,
        );
    }

    getPayment(
        paymentId: string,
    ) {

        return this.paymentMap.get(
            paymentId,
        );
    }
}
