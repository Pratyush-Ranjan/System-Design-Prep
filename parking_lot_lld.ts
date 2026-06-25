enum VehicleType {
    BIKE = "BIKE",
    CAR = "CAR",
    TRUCK = "TRUCK"
}

class Vehicle {
    constructor(
        private readonly vehicleNumber: string,
        private readonly vehicleType: VehicleType
    ) {}

    getVehicleNumber(): string {
        return this.vehicleNumber;
    }

    getVehicleType(): VehicleType {
        return this.vehicleType;
    }
}

class ParkingSlot {
    private currentVehicle: Vehicle | null = null;

    constructor(
        private readonly slotId: string,
        private readonly vehicleType: VehicleType,
        private readonly floorId: string
    ) {}

    getSlotId(): string {
        return this.slotId;
    }

    getVehicleType(): VehicleType {
        return this.vehicleType;
    }

    isAvailable(): boolean {
        return this.currentVehicle === null;
    }

    park(vehicle: Vehicle): void {
        this.currentVehicle = vehicle;
    }

    freeSlot(): void {
        this.currentVehicle = null;
    }
}

class ParkingFloor {
    constructor(
        private readonly floorId: string,
        private readonly slots: ParkingSlot[]
    ) {}

    getFloorId(): string {
        return this.floorId;
    }

    getSlots(): ParkingSlot[] {
        return this.slots;
    }
}

class Ticket {
    private readonly ticketId: string;
    private exitTime?: Date;
    private amount?: number;

    constructor(
        private readonly vehicle: Vehicle,
        private readonly slot: ParkingSlot,
        private readonly entryTime: Date
    ) {
        this.ticketId = crypto.randomUUID();
    }

    getTicketId(): string {
        return this.ticketId;
    }

    getVehicle(): Vehicle {
        return this.vehicle;
    }

    getSlot(): ParkingSlot {
        return this.slot;
    }

    getEntryTime(): Date {
        return this.entryTime;
    }

    getExitTime(): Date | undefined {
        return this.exitTime;
    }

    markExit(exitTime: Date): void {
        this.exitTime = exitTime;
    }

    setAmount(amount: number): void {
        this.amount = amount;
    }

    getAmount(): number | undefined {
        return this.amount;
    }
}

interface SlotAssignmentStrategy {
    assignSlot(
        vehicle: Vehicle,
        floors: ParkingFloor[]
    ): ParkingSlot | null;
}

class FirstAvailableSlotStrategy
    implements SlotAssignmentStrategy {

    assignSlot(
        vehicle: Vehicle,
        floors: ParkingFloor[]
    ): ParkingSlot | null {

        for (const floor of floors) {
            for (const slot of floor.getSlots()) {

                if (
                    slot.isAvailable() &&
                    slot.getVehicleType() ===
                        vehicle.getVehicleType()
                ) {
                    return slot;
                }
            }
        }

        return null;
    }
}

interface PricingStrategy {
    calculateAmount(ticket: Ticket): number;
}

class FixedPricingStrategy
    implements PricingStrategy {

    calculateAmount(ticket: Ticket): number {

        switch (
            ticket.getVehicle()
                .getVehicleType()
        ) {
            case VehicleType.BIKE:
                return 50;

            case VehicleType.CAR:
                return 100;

            case VehicleType.TRUCK:
                return 200;
        }
    }
}

class TimeBasedPricingStrategy
    implements PricingStrategy {

    calculateAmount(ticket: Ticket): number {

        const entry =
            ticket.getEntryTime();

        const exit =
            ticket.getExitTime();

        if (!exit) {
            throw new Error(
                "Vehicle not exited yet"
            );
        }

        const hours =
            (exit.getTime() -
                entry.getTime()) /
            (1000 * 60 * 60);

        const vehicleType =
            ticket.getVehicle()
                .getVehicleType();

        if (vehicleType === VehicleType.BIKE) {
            if (hours <= 2) return 50;
            if (hours <= 4) return 75;
            return 100;
        }

        if (vehicleType === VehicleType.CAR) {
            if (hours <= 2) return 100;
            if (hours <= 4) return 150;
            return 200;
        }

        if (hours <= 2) return 200;
        if (hours <= 4) return 275;
        return 400;
    }
}

interface PaymentStrategy {
    pay(amount: number): boolean;
}

class CashPaymentStrategy
    implements PaymentStrategy {

    pay(amount: number): boolean {

        console.log(
            `Cash payment of ${amount}`
        );

        return true;
    }
}

class CardPaymentStrategy
    implements PaymentStrategy {

    pay(amount: number): boolean {

        console.log(
            `Card payment of ${amount}`
        );

        return true;
    }
}

class UPIPaymentStrategy
    implements PaymentStrategy {

    pay(amount: number): boolean {

        console.log(
            `UPI payment of ${amount}`
        );

        return true;
    }
}

class PaymentService {

    constructor(
        private paymentStrategy:
            PaymentStrategy
    ) {}

    processPayment(
        amount: number
    ): boolean {

        return this.paymentStrategy.pay(
            amount
        );
    }
}

class ParkingLot {

    private activeTickets:
        Map<string, Ticket> = new Map();

    constructor(
        private readonly floors:
            ParkingFloor[],
        private readonly slotStrategy:
            SlotAssignmentStrategy,
        private readonly pricingStrategy:
            PricingStrategy
    ) {}

    parkVehicle(
        vehicle: Vehicle
    ): Ticket {

        const slot =
            this.slotStrategy.assignSlot(
                vehicle,
                this.floors
            );

        if (!slot) {
            throw new Error(
                "Parking Full"
            );
        }

        slot.park(vehicle);

        const ticket =
            new Ticket(
                vehicle,
                slot,
                new Date()
            );

        this.activeTickets.set(
            vehicle.getVehicleNumber(),
            ticket
        );

        return ticket;
    }

    exitVehicle(
        vehicleNumber: string
    ): Ticket {

        const ticket =
            this.activeTickets.get(
                vehicleNumber
            );

        if (!ticket) {
            throw new Error(
                "Ticket not found"
            );
        }

        ticket.markExit(
            new Date()
        );

        const amount =
            this.pricingStrategy
                .calculateAmount(
                    ticket
                );

        ticket.setAmount(amount);

        return ticket;
    }

    completePayment(
        ticket: Ticket,
        paymentService:
            PaymentService
    ): void {

        const success =
            paymentService.processPayment(
                ticket.getAmount()!
            );

        if (!success) {
            throw new Error(
                "Payment Failed"
            );
        }

        ticket.getSlot().freeSlot();

        this.activeTickets.delete(
            ticket.getVehicle()
                .getVehicleNumber()
        );
    }
}


Vehicle
ParkingSlot
ParkingFloor
Ticket
ParkingLot

PricingStrategy
FixedPricing
TimeBasedPricing

SlotAssignmentStrategy
FirstAvailableStrategy
