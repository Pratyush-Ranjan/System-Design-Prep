User
Doctor
Patient
Appointment
DoctorService
PatientService
AppointmentService
SearchService
RankingStrategy

export enum Specialization {
    CARDIOLOGIST,
    DERMATOLOGIST,
    ORTHOPEDIC,
    PEDIATRICIAN,
    GENERAL_PHYSICIAN,
}

export enum AppointmentStatus {
    BOOKED,
    CANCELLED,
}

export abstract class User {

    constructor(
        public id: string,
        public name: string,
    ) {}
}

export class Patient extends User {

    constructor(
        id: string,
        name: string,
    ) {
        super(id, name);
    }
}

export class Doctor extends User {
  
    public availableSlots = new Set<number>();

    constructor(
        id: string,
        name: string,
        public specialization: Specialization,
        public rating: number,
    ) {
        super(id, name);
    }
}

export class Appointment {

    constructor(
        public id: string,
        public doctor: Doctor,
        public patient: Patient,
        public slotStartTime: number,
        public status: AppointmentStatus,
    ) {}

    get slotEndTime(): number {
        return this.slotStartTime + 30 * 60 * 1000;
    }
}

export class DoctorSlot {

    constructor(
        public doctor: Doctor,
        public slotStartTime: number,
    ) {}

    get slotEndTime(): number {
        return this.slotStartTime + 30 * 60 * 1000;
    }
}

export interface RankingStrategy {

    rank(
        doctorSlots: DoctorSlot[],
    ): DoctorSlot[];
}

export class TimeRankingStrategy
    implements RankingStrategy {

    public rank(
        doctorSlots: DoctorSlot[],
    ): DoctorSlot[] {

        return doctorSlots.sort(
            (a, b) =>
                a.slotStartTime -
                b.slotStartTime,
        );
    }
}

export class RatingRankingStrategy
    implements RankingStrategy {

    public rank(
        doctorSlots: DoctorSlot[],
    ): DoctorSlot[] {

        return doctorSlots.sort((a, b) => {

            if (
                a.doctor.rating !==
                b.doctor.rating
            ) {
                return (
                    b.doctor.rating -
                    a.doctor.rating
                );
            }

            return (
                a.slotStartTime -
                b.slotStartTime
            );
        });
    }
}

export class DoctorService {

    public doctorMap = new Map<string, Doctor>();
    public specializationMap =
        new Map<
            Specialization,
            Doctor[]
        >();

    public registerDoctor(
        doctor: Doctor,
    ): void {

        this.doctorMap.set(
            doctor.id,
            doctor,
        );

        if (
            !this.specializationMap.has(
                doctor.specialization,
            )
        ) {
            this.specializationMap.set(
                doctor.specialization,
                [],
            );
        }

        this.specializationMap
            .get(doctor.specialization)!
            .push(doctor);
    }

    public addAvailability(
        doctorId: string,
        slotStartTime: number,
    ): void {

        const doctor =
            this.doctorMap.get(
                doctorId,
            );

        if (!doctor) {
            throw new Error(
                "Doctor not found",
            );
        }

        doctor.availableSlots.add(
            slotStartTime,
        );
    }

    public removeAvailability(
        doctorId: string,
        slotStartTime: number,
    ): void {

        const doctor =
            this.doctorMap.get(
                doctorId,
            );

        if (!doctor) {
            throw new Error(
                "Doctor not found",
            );
        }

        doctor.availableSlots.delete(
            slotStartTime,
        );
    }

    public getDoctorsBySpecialization(
        specialization: Specialization,
    ): Doctor[] {

        return (
            this.specializationMap.get(
                specialization,
            ) ?? []
        );
    }
}

export class PatientService {
  
    public patientMap =
        new Map<string, Patient>();

    public registerPatient(
        patient: Patient,
    ): void {

        this.patientMap.set(
            patient.id,
            patient,
        );
    }
}

export class SearchService {

    constructor(
        private doctorService: DoctorService,
    ) {}

    public searchDoctors(
        specialization: Specialization,
        rankingStrategy: RankingStrategy,
    ): DoctorSlot[] {

        const doctors =
            this.doctorService
                .getDoctorsBySpecialization(
                    specialization,
                );

        const availableDoctorSlots: DoctorSlot[] = [];

        for (const doctor of doctors) {

            for (const slot of doctor.availableSlots) {

                availableDoctorSlots.push(
                    new DoctorSlot(
                        doctor,
                        slot,
                    ),
                );
            }
        }

        return rankingStrategy.rank(availableDoctorSlots);
    }
}

export class AppointmentService {

    public appointmentMap = new Map<string, Appointment>();
    public patientAppointments = new Map<string, Appointment[]>();
    public bookedSlots = new Map<string, string>();
    public waitList = new Map<string, Patient[]>();

    constructor(
        private doctorService: DoctorService,
    ) {}

    private getSlotKey(
        doctorId: string,
        slot: number,
    ): string {

        return `${doctorId}_${slot}`;
    }

    private hasOverlap(
        patient: Patient,
        slotStart: number,
    ): boolean {

        const appointments =
            this.patientAppointments.get(
                patient.id,
            ) ?? [];

        const slotEnd =
            slotStart +
            30 * 60 * 1000;

        for (const appointment of appointments) {

            if (
                appointment.status ===
                AppointmentStatus.CANCELLED
            ) {
                continue;
            }

            const existingStart =
                appointment.slotStartTime;

            const existingEnd =
                appointment.slotEndTime;

            if (
                !(
                    existingEnd <= slotStart ||
                    existingStart >= slotEnd
                )
            ) {
                return true;
            }
        }

        return false;
    }

    public bookAppointment(
        appointmentId: string,
        patient: Patient,
        doctorId: string,
        slotStart: number,
    ): void {

        const doctor =
            this.doctorService
                .doctorMap
                .get(doctorId);

        if (!doctor) {
            throw new Error(
                "Doctor not found",
            );
        }

        if (
            this.hasOverlap(
                patient,
                slotStart,
            )
        ) {
            throw new Error(
                "Patient already has appointment during this time.",
            );
        }

        const key =
            this.getSlotKey(
                doctor.id,
                slotStart,
            );

        if (
            this.bookedSlots.has(key)
        ) {

            if (
                !this.waitList.has(key)
            ) {
                this.waitList.set(
                    key,
                    [],
                );
            }

            this.waitList
                .get(key)!
                .push(patient);

            console.log(
                `${patient.name} added to waitlist.`,
            );

            return;
        }

        if (
            !doctor.availableSlots.has(
                slotStart,
            )
        ) {
            throw new Error(
                "Slot unavailable",
            );
        }
      
        const appointment =
            new Appointment(
                appointmentId,
                doctor,
                patient,
                slotStart,
                AppointmentStatus.BOOKED,
            );

        this.appointmentMap.set(
            appointmentId,
            appointment,
        );

        this.bookedSlots.set(
            key,
            appointmentId,
        );

        if (
            !this.patientAppointments.has(
                patient.id,
            )
        ) {
            this.patientAppointments.set(
                patient.id,
                [],
            );
        }

        this.patientAppointments
            .get(patient.id)!
            .push(appointment);

        doctor.availableSlots.delete(
            slotStart,
        );

        console.log(
            `Appointment booked for ${patient.name}`,
        );
    }

    public cancelAppointment(
        appointmentId: string,
    ): void {

        const appointment =
            this.appointmentMap.get(
                appointmentId,
            );

        if (!appointment) {
            return;
        }

        if (
            appointment.status ===
            AppointmentStatus.CANCELLED
        ) {
            return;
        }

        appointment.status =
            AppointmentStatus.CANCELLED;

        const doctor =
            appointment.doctor;

        const slot =
            appointment.slotStartTime;

        const key =
            this.getSlotKey(
                doctor.id,
                slot,
            );

        this.bookedSlots.delete(
            key,
        );

        const queue = this.waitList.get(key);
      
        if (
            !queue ||
            queue.length === 0
        ) {

            doctor.availableSlots.add(
                slot,
            );

            console.log(
                "Slot released.",
            );

            return;
        }

        const nextPatient =
            queue.shift()!;

        console.log(
            `Auto allocated to ${nextPatient.name}`,
        );

        this.bookAppointment(
            `AUTO_${Date.now()}`,
            nextPatient,
            doctor.id,
            slot,
        );
    }

    public getAppointments(
        patientId: string,
    ): Appointment[] {

        return (
            this.patientAppointments.get(
                patientId,
            ) ?? []
        );
    }
}
