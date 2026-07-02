User
Movie
MovieService

Seat
Screen
Theatre
Show
ShowService

SeatLock
SeatLockService

Booking
BookingService

PaymentStrategy
    ├── CardPayment
    └── UpiPayment

PaymentService

NotificationService

class User {
    constructor(
        private id: string,
        private name: string,
        private email: string,
    ) {}

    public getId(): string {
        return this.id;
    }

    public getEmail(): string {
        return this.email;
    }

    public getName(): string {
        return this.name;
    }
}

class Movie {
    constructor(
        private id: string,
        private name: string,
        private durationInMinutes: number,
        private language: string,
    ) {}

    public getId(): string {
        return this.id;
    }

    public getName(): string {
        return this.name;
    }

    public getDuration(): number {
        return this.durationInMinutes;
    }

    public getLanguage(): string {
        return this.language;
    }
}

class MovieService {

    private cityMovieMap = new Map<string, Movie[]>();

    public addMovie(
        city: string,
        movie: Movie,
    ): void {

        if (!this.cityMovieMap.has(city)) {
            this.cityMovieMap.set(city, []);
        }

        this.cityMovieMap.get(city)!.push(movie);
    }

    public getMovies(
        city: string,
    ): Movie[] {

        return this.cityMovieMap.get(city) ?? [];
    }

    public getMovieById(
        city: string,
        movieId: string,
    ): Movie | undefined {

        return this.getMovies(city).find(
            movie => movie.getId() === movieId,
        );
    }
}

enum SeatType {
    REGULAR,
    PREMIUM,
    RECLINER,
}

class Seat {

    constructor(
        private id: string,
        private seatNumber: string,
        private seatType: SeatType,
        private price: number,
    ) {}

    public getId(): string {
        return this.id;
    }

    public getSeatNumber(): string {
        return this.seatNumber;
    }

    public getSeatType(): SeatType {
        return this.seatType;
    }

    public getPrice(): number {
        return this.price;
    }
}

class Screen {

    constructor(
        private id: string,
        private name: string,
        private seats: Seat[],
    ) {}

    public getId(): string {
        return this.id;
    }

    public getSeats(): Seat[] {
        return this.seats;
    }
}

class Theatre {

    constructor(
        private id: string,
        private name: string,
        private city: string,
        private screens: Screen[],
    ) {}

    public getId(): string {
        return this.id;
    }

    public getCity(): string {
        return this.city;
    }

    public getScreens(): Screen[] {
        return this.screens;
    }
}

class Show {

    constructor(
        private id: string,
        private movie: Movie,
        private theatre: Theatre,
        private screen: Screen,
        private startTime: Date,
        private endTime: Date,
    ) {}

    public getId(): string {
        return this.id;
    }

    public getMovie(): Movie {
        return this.movie;
    }

    public getTheatre(): Theatre {
        return this.theatre;
    }

    public getScreen(): Screen {
        return this.screen;
    }

    public getStartTime(): Date {
        return this.startTime;
    }

    public getEndTime(): Date {
        return this.endTime;
    }
}

class ShowService {

    private cityShows = new Map<string, Show[]>();

    public addShow(
        show: Show,
    ): void {

        const city = show.getTheatre().getCity();

        if (!this.cityShows.has(city)) {
            this.cityShows.set(city, []);
        }

        this.cityShows.get(city)!.push(show);
    }

    public getShowsByMovie(
        city: string,
        movieId: string,
    ): Show[] {

        const shows = this.cityShows.get(city) ?? [];

        return shows.filter(
            show => show.getMovie().getId() === movieId,
        );
    }

    public getShow(
        showId: string,
    ): Show | undefined {

        for (const shows of this.cityShows.values()) {

            for (const show of shows) {

                if (show.getId() === showId) {
                    return show;
                }
            }
        }

        return undefined;
    }

    public getAllShows(
        city: string,
    ): Show[] {

        return this.cityShows.get(city) ?? [];
    }
}

enum BookingStatus {
    INITIATED,
    PAYMENT_PENDING,
    CONFIRMED,
    CANCELLED,
    EXPIRED,
}

class Booking {

    constructor(
        private id: string,
        private user: User,
        private show: Show,
        private seats: Seat[],
        private amount: number,
        private status: BookingStatus,
    ) {}

    public getId(): string {
        return this.id;
    }

    public getUser(): User {
        return this.user;
    }

    public getShow(): Show {
        return this.show;
    }

    public getSeats(): Seat[] {
        return this.seats;
    }

    public getAmount(): number {
        return this.amount;
    }

    public getStatus(): BookingStatus {
        return this.status;
    }

    public setStatus(status: BookingStatus): void {
        this.status = status;
    }
}

class SeatLock {

    constructor(
        private showId: string,
        private seatId: string,
        private userId: string,
        private expiryTime: Date,
    ) {}

    public getShowId(): string {
        return this.showId;
    }

    public getSeatId(): string {
        return this.seatId;
    }

    public getUserId(): string {
        return this.userId;
    }

    public isExpired(): boolean {
        return Date.now() > this.expiryTime.getTime();
    }
}

class SeatLockService {

    /* showId ↓ seatId ↓ SeatLock */

    private lockedSeats = new Map<
        string,
        Map<string, SeatLock>
    >();

    constructor(
        private lockDurationMs = 7 * 60 * 1000,
    ) {

        setInterval(() => {

            this.clearExpiredLocks();

        }, 60 * 1000);
    }

    public lockSeat(
        showId: string,
        seatId: string,
        userId: string,
    ): boolean {

        if (!this.lockedSeats.has(showId)) {
            this.lockedSeats.set(
                showId,
                new Map(),
            );
        }

        const seatLocks =
            this.lockedSeats.get(showId)!;

        const existingLock =
            seatLocks.get(seatId);

        if (
            existingLock &&
            !existingLock.isExpired()
        ) {
            return false;
        }

        seatLocks.set(
            seatId,
            new SeatLock(
                showId,
                seatId,
                userId,
                new Date(
                    Date.now() + this.lockDurationMs,
                ),
            ),
        );

        return true;
    }

    public unlockSeats(
        showId: string,
        seats: Seat[],
    ): void {
        const seatLocks = this.lockedSeats.get(showId);
        for (const seat of seats) {
            seatLocks.delete(seat.getId());
        }
    }

    public isSeatLocked(
        showId: string,
        seatId: string,
    ): boolean {

        const seatLocks =
            this.lockedSeats.get(showId);

        if (!seatLocks) {
            return false;
        }

        const lock =
            seatLocks.get(seatId);

        if (!lock) {
            return false;
        }

        if (lock.isExpired()) {

            seatLocks.delete(seatId);

            return false;
        }

        return true;
    }

    private clearExpiredLocks(): void {

        for (const seatLocks of this.lockedSeats.values()) {

            for (const [seatId, lock] of seatLocks) {

                if (lock.isExpired()) {

                    seatLocks.delete(seatId);
                }
            }
        }
    }
}

interface PaymentStrategy {

    pay(
        amount: number,
    ): boolean;
}

class CardPayment implements PaymentStrategy {

    public pay(
        amount: number,
    ): boolean {

        console.log(
            `Processing Card Payment of ₹${amount}`,
        );

        return true;
    }
}

class UpiPayment implements PaymentStrategy {

    public pay(
        amount: number,
    ): boolean {

        console.log(
            `Processing UPI Payment of ₹${amount}`,
        );

        return true;
    }
}

enum PaymentMode {
    CARD,
    UPI,
}

class PaymentService {

    private paymentRegistry =
        new Map<PaymentMode, PaymentStrategy>();

    constructor() {

        this.paymentRegistry.set(
            PaymentMode.CARD,
            new CardPayment(),
        );

        this.paymentRegistry.set(
            PaymentMode.UPI,
            new UpiPayment(),
        );
    }

    public processPayment(
        paymentMode: PaymentMode,
        amount: number,
    ): boolean {

        const paymentStrategy =
            this.paymentRegistry.get(paymentMode);

        if (!paymentStrategy) {
            throw new Error(
                "Payment Mode Not Supported",
            );
        }

        return paymentStrategy.pay(amount);
    }
}

class NotificationService {

    public sendBookingConfirmation(
        booking: Booking,
    ): void {

        console.log(
            `Booking Confirmed for ${booking.getUser().getName()}`
        );

        console.log(
            `Email sent to ${booking.getUser().getEmail()}`
        );
    }

    public sendBookingCancelled(
        booking: Booking,
    ): void {

        console.log(
            `Booking Cancelled for ${booking.getUser().getName()}`
        );
    }
}

class BookingService {

    private bookings =
        new Map<string, Booking>();

    constructor(
        private seatLockService: SeatLockService,
        private paymentService: PaymentService,
        private notificationService: NotificationService,
    ) {}

    public createBooking(
        bookingId: string,
        user: User,
        show: Show,
        selectedSeats: Seat[],
    ): Booking {

        for (const seat of selectedSeats) {

            const locked =
                this.seatLockService.lockSeat(
                    show.getId(),
                    seat.getId(),
                    user.getId(),
                );

            if (!locked) {

                this.seatLockService.unlockSeats(
                    show.getId(),
                    selectedSeats,
                );

                throw new Error(
                    `Seat ${seat.getSeatNumber()} is already locked`
                );
            }
        }

        let amount = 0;

        for (const seat of selectedSeats) {
            amount += seat.getPrice();
        }

        const booking = new Booking(
            bookingId,
            user,
            show,
            selectedSeats,
            amount,
            BookingStatus.PAYMENT_PENDING,
        );

        this.bookings.set(
            bookingId,
            booking,
        );

        return booking;
    }

    public makePayment(
        bookingId: string,
        paymentMode: PaymentMode,
    ): boolean {

        const booking =
            this.bookings.get(bookingId);

        if (!booking) {
            throw new Error(
                "Booking Not Found",
            );
        }

        const paymentSuccessful =
            this.paymentService.processPayment(
                paymentMode,
                booking.getAmount(),
            );

        if (paymentSuccessful) {

            booking.setStatus(
                BookingStatus.CONFIRMED,
            );

            this.notificationService
                .sendBookingConfirmation(
                    booking,
                );

            return true;
        }

        booking.setStatus(
            BookingStatus.CANCELLED,
        );

        this.seatLockService.unlockSeats(
            booking.getShow().getId(),
            booking.getSeats(),
        );

        this.notificationService
            .sendBookingCancelled(
                booking,
            );

        return false;
    }

    public cancelBooking(
        bookingId: string,
    ): void {

        const booking =
            this.bookings.get(bookingId);

        if (!booking) {
            return;
        }

        booking.setStatus(
            BookingStatus.CANCELLED,
        );

        this.seatLockService.unlockSeats(
            booking.getShow().getId(),
            booking.getSeats(),
        );

        this.notificationService
            .sendBookingCancelled(
                booking,
            );
    }

    public getBookingsOfUser(
        userId: string,
    ): Booking[] {

        const result: Booking[] = [];

        for (const booking of this.bookings.values()) {

            if (
                booking.getUser().getId() ===
                userId
            ) {
                result.push(booking);
            }
        }

        return result;
    }
}
