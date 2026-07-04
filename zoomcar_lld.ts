User
Car
Location
Booking
CarService
BookingService
SearchService
PaymentStrategy
    CardPayment
    UpiPayment
PricingStrategy
    NormalPricing
    WeekendPricing
    SurgePricing

class User{
    constructor(
        public id:string,
        public name:string,
        public licenseNumber:string,
    ){}
}
enum CarType{
    HATCHBACK,
    SEDAN,
    SUV,
    LUXURY
}
enum CarStatus{
    AVAILABLE,
    BOOKED,
    MAINTENANCE
}
class Location{

    constructor(
        public city:string,
        public latitude:number,
        public longitude:number,
    ){}
}
class Car{

    constructor(
        public id:string,
        public model:string,
        public type:CarType,
        public location:Location,
        public hourlyPrice:number,
        public status:CarStatus,
    ){}
}
enum BookingStatus{
    BOOKED,
    CANCELLED,
    STARTED,
    COMPLETED,
}
class Booking{

    constructor(
        public id:string,
        public user:User,
        public car:Car,
        public startTime:number,
        public endTime:number,
        public totalPrice:number,
        public status:BookingStatus,
    ){}
}

interface PaymentStrategy{
    pay(amount:number):boolean;
}
class CardPayment implements PaymentStrategy{
}
class UpiPayment implements PaymentStrategy{
}

interface PricingStrategy{

    calculatePrice(
        car:Car,
        start:number,
        end:number,
    ):number;

}
class NormalPricing implements PricingStrategy{
}
class WeekendPricing implements PricingStrategy{
}
class SurgePricing implements PricingStrategy{
}

export class CarService {

    public carMap = new Map<string, Car>();
    public cityCarMap = new Map<string, Car[]>();

    public registerCar(
        car: Car,
    ): void {

        this.carMap.set(
            car.id,
            car,
        );

        if (
            !this.cityCarMap.has(
                car.location.city,
            )
        ) {
            this.cityCarMap.set(
                car.location.city,
                [],
            );
        }

        this.cityCarMap
            .get(car.location.city)!
            .push(car);
    }

    public updateLocation(
        carId: string,
        location: Location,
    ): void {

        const car =
            this.carMap.get(carId);

        if (!car) {
            throw new Error(
                "Car not found",
            );
        }

        const oldCars =
            this.cityCarMap.get(
                car.location.city,
            ) ?? [];

        this.cityCarMap.set(
            car.location.city,
            oldCars.filter(
                c => c.id !== car.id,
            ),
        );

        car.location = location;

        if (
            !this.cityCarMap.has(
                location.city,
            )
        ) {
            this.cityCarMap.set(
                location.city,
                [],
            );
        }

        this.cityCarMap
            .get(location.city)!
            .push(car);
    }

    public markMaintenance(
        carId: string,
    ): void {

        const car =
            this.carMap.get(carId);

        if (!car) {
            throw new Error(
                "Car not found",
            );
        }

        car.status =
            CarStatus.MAINTENANCE;
    }

    public markAvailable(
        carId: string,
    ): void {

        const car =
            this.carMap.get(carId);

        if (!car) {
            throw new Error(
                "Car not found",
            );
        }

        car.status =
            CarStatus.AVAILABLE;
    }
}

export class SearchService {

    constructor(
        private carService: CarService,
        private bookingService: BookingService,
    ) {}

    public searchCars(
        city: string,
        startTime: number,
        endTime: number,
        carType?: CarType,
    ): Car[] {

        const cars =
            this.carService
                .cityCarMap
                .get(city) ?? [];

        const result: Car[] = [];

        for (const car of cars) {

            if (
                car.status !==
                CarStatus.AVAILABLE
            ) {
                continue;
            }

            if (
                carType &&
                car.type !== carType
            ) {
                continue;
            }

            if (
                this.bookingService.isCarAvailable(
                    car,
                    startTime,
                    endTime,
                )
            ) {
                result.push(car);
            }
        }

        return result;
    }
}

export class BookingService {

    public bookingMap = new Map<string, Booking>();
    public userBookings = new Map<string, Booking[]>();
    public carBookings = new Map<string, Booking[]>();
    public pricingStrategy: PricingStrategy;
    public paymentRegistry = new Map<string, PaymentStrategy>();

    constructor(
        private carService: CarService,
        pricingStrategy: PricingStrategy,
    ) {
        this.pricingStrategy = pricingStrategy;

        this.paymentRegistry.set(
            "CARD",
            new CardPayment(),
        );

        this.paymentRegistry.set(
            "UPI",
            new UpiPayment(),
        );
    }

    public isCarAvailable(
        car: Car,
        startTime: number,
        endTime: number,
    ): boolean {

        const bookings =
            this.carBookings.get(car.id) ?? [];

        for (const booking of bookings) {

            if (
                booking.status ===
                BookingStatus.CANCELLED
            ) {
                continue;
            }

            if ( booking.endTime >= startTime || booking.startTime <= endTime) {
                return false;
            }
        }

        return true;
    }

    public createBooking(
        bookingId: string,
        user: User,
        carId: string,
        startTime: number,
        endTime: number,
        paymentMode: string,
    ): Booking {

        const car =
            this.carService.carMap.get(carId);

        if (!car) {
            throw new Error("Car not found");
        }

        if (
            !this.isCarAvailable(
                car,
                startTime,
                endTime,
            )
        ) {
            throw new Error(
                "Car already booked.",
            );
        }

        const amount =
            this.pricingStrategy.calculatePrice(
                car,
                startTime,
                endTime,
            );

        const payment =
            this.paymentRegistry.get(
                paymentMode,
            );

        if (!payment) {
            throw new Error(
                "Invalid payment mode",
            );
        }

        const success =
            payment.pay(amount);

        if (!success) {
            throw new Error(
                "Payment Failed",
            );
        }

        const booking =
            new Booking(
                bookingId,
                user,
                car,
                startTime,
                endTime,
                amount,
                BookingStatus.BOOKED,
            );

        this.bookingMap.set(
            booking.id,
            booking,
        );

        if (
            !this.userBookings.has(
                user.id,
            )
        ) {
            this.userBookings.set(
                user.id,
                [],
            );
        }

        this.userBookings.get(user.id)!.push(booking);

        if (
            !this.carBookings.has(
                car.id,
            )
        ) {
            this.carBookings.set(
                car.id,
                [],
            );
        }

        this.carBookings
            .get(car.id)!
            .push(booking);

        return booking;
    }

    public cancelBooking(
        bookingId: string,
    ): void {

        const booking =
            this.bookingMap.get(
                bookingId,
            );

        if (!booking) {
            throw new Error(
                "Booking not found",
            );
        }

        booking.status =
            BookingStatus.CANCELLED;

        console.log(
            "Refund initiated.",
        );
    }

    public getUserBookings(
        userId: string,
    ): Booking[] {

        return (
            this.userBookings.get(
                userId,
            ) ?? []
        );
    }

    public getCarBookings(
        carId: string,
    ): Booking[] {

        return (
            this.carBookings.get(
                carId,
            ) ?? []
        );
    }
}
