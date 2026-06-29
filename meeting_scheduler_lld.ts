enum BookingStatus {
    SCHEDULED,
    CANCELLED,
    COMPLETED,
}

class User {

    constructor(
        private userId: string,
        private name: string,
        private email: string,
    ) {}

    getUserId() {
        return this.userId;
    }

    getEmail(){
        return this.email;
    }
}

class MeetingRoom {

    constructor(
        private roomId: string,
        private capacity: number,
        private address: string,
    ) {}

    getRoomId() {
        return this.roomId;
    }

    getCapacity() {
        return this.capacity;
    }
}

class Booking {

    private status = BookingStatus.SCHEDULED;

    constructor(
        private bookingId: string,
        private title: string,
        private host: User,
        private startTime: Date,
        private endTime: Date,
        private room: MeetingRoom,
        private participants: User[],
    ) {}

    getBookingId() {
        return this.bookingId;
    }

    getStartTime() {
        return this.startTime;
    }

    getEndTime() {
        return this.endTime;
    }

    getRoom() {
        return this.room;
    }

    getParticipants() {
        return this.participants;
    }

    cancel() {
        this.status = BookingStatus.CANCELLED;
    }

    isCancelled() {
        return this.status === BookingStatus.CANCELLED;
    }
}

interface NotificationService {
    notify(booking: Booking, users: User[]): void;
}

class EmailNotificationService implements NotificationService {

    notify(
        booking: Booking,
        users: User[],
    ): void {

        for (const user of users) {
            this.sendEmail(user, booking);
        }
    }

    private sendEmail(
        user: User,
        booking: Booking,
    ): void {

        console.log(
            `Sending email to ${user.getEmail()}
              Meeting: ${booking.getTitle()}
              Room: ${booking.getRoom().getRoomId()}
              Start: ${booking.getStartTime()}
              End: ${booking.getEndTime()}`
        );
    }
}

class MeetingScheduler {

    private rooms: MeetingRoom[] = [];

    private roomBookings = new Map<string, Booking[]>();

    private userMeetings = new Map<string, Booking[]>();

    constructor(
        private notificationService: NotificationService,
    ) {}

    addRoom(room: MeetingRoom) {
        this.rooms.push(room);
    }

    public checkAvailableRooms(
        start: Date,
        end: Date,
        capacity: number,
    ): MeetingRoom[] {

        const availableRooms: MeetingRoom[] = [];

        for (const room of this.rooms) {

            if (room.getCapacity() < capacity) {
                continue;
            }

            if (this.isRoomAvailable(room.getRoomId(), start, end)) {
                availableRooms.push(room);
            }
        }

        return availableRooms;
    }

    private isRoomAvailable(
        roomId: string,
        start: Date,
        end: Date,
    ): boolean {

        const bookings = this.roomBookings.get(roomId) ?? [];

        let low = 0;
        let high = bookings.length - 1;

        while (low <= high) {

            const mid = Math.floor((low + high) / 2);

            if (bookings[mid].getStartTime().getTime() < start.getTime()) {
                low = mid + 1;
            } else {
                high = mid - 1;
            }
        }

        // Check previous booking
        if (
            high >= 0 &&
            !bookings[high].isCancelled() &&
            bookings[high].getEndTime().getTime() > start.getTime()
        ) {
            return false;
        }

        // Check next booking
        if (
            low < bookings.length &&
            !bookings[low].isCancelled() &&
            bookings[low].getStartTime().getTime() < end.getTime()
        ) {
            return false;
        }

        return true;
    }

    public bookRoom(
        room: MeetingRoom,
        title: string,
        start: Date,
        end: Date,
        host: User,
        participants: User[],
    ): Booking {

        if (!this.isRoomAvailable(room.getRoomId(), start, end)) {
            throw new Error("Room not available");
        }

        const allParticipants = [...participants, host];

        const booking = new Booking(
            crypto.randomUUID(),
            title,
            host,
            start,
            end,
            room,
            allParticipants,
        );

        let roomBookings = this.roomBookings.get(room.getRoomId()) ?? [];

        roomBookings.push(booking);

        roomBookings.sort(
            (a, b) =>
                a.getStartTime().getTime() -
                b.getStartTime().getTime(),
        );

        this.roomBookings.set(room.getRoomId(), roomBookings);

        for (const user of allParticipants) {

            const meetings =
                this.userMeetings.get(user.getUserId()) ?? [];

            meetings.push(booking);

            this.userMeetings.set(user.getUserId(), meetings);
        }

        this.notificationService.notify(
            booking,
            allParticipants,
        );

        return booking;
    }

    public cancelMeeting(booking: Booking) {

        booking.cancel();

        this.notificationService.notify(
            booking,
            booking.getParticipants(),
        );
    }

    public getRoomCalendar(room: MeetingRoom): Booking[] {

        return this.roomBookings.get(room.getRoomId()) ?? [];
    }

    public getUserMeetings(user: User): Booking[] {

        return this.userMeetings.get(user.getUserId()) ?? [];
    }
}
