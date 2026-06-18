enum State {
    IDLE,
    MOVING,
    DOOR_OPEN,
    MAINTENANCE
}

enum Direction {
    UP,
    DOWN,
    IDLE
}

class ExternalRequest {
    constructor(
        private sourceFloor: number,
        private direction: Direction
    ) {}

    getSourceFloor(): number {
        return this.sourceFloor;
    }

    getDirection(): Direction {
        return this.direction;
    }
}

interface ElevatorObserver {
    update(elevator: Elevator): void;
}

class Floor implements ElevatorObserver {

    private floorNumber: number;

    private elevatorDisplay:
        Map<number, [number, Direction]>;

    constructor(
        floor: number,
        elevators: Elevator[]
    ) {
        this.floorNumber = floor;

        this.elevatorDisplay = new Map();

        for (const elevator of elevators) {
            this.elevatorDisplay.set(
                elevator.getId(),
                [1, Direction.IDLE]
            );
        }
    }

    update(
        elevator: Elevator
    ): void {
        this.elevatorDisplay.set(
            elevator.getId(),
            [
                elevator.getCurrentFloor(),
                elevator.getDirection()
            ]
        );
    }

    display(): void {
        for (const [id, value] of this.elevatorDisplay) {
            console.log(
                `Elevator ${id} Floor ${value[0]} Direction ${value[1]}`
            );
        }
    }

    pressUp(): ExternalRequest {
        return new ExternalRequest(
            this.floorNumber,
            Direction.UP
        );
    }

    pressDown(): ExternalRequest {
        return new ExternalRequest(
            this.floorNumber,
            Direction.DOWN
        );
    }
}

interface DispatchStrategy {
    assignElevator(
        request: ExternalRequest,
        elevators: Elevator[]
    ): Elevator;
}

class LookStrategy
implements DispatchStrategy {

    assignElevator(
        request: ExternalRequest,
        elevators: Elevator[]
    ): Elevator {

        let result: Elevator | null = null;

        let minCost =
            Number.MAX_SAFE_INTEGER;

        for (const elevator of elevators) {

            const cost =
                elevator.estimatePickupCost(
                    request
                );

            if (cost < minCost) {
                minCost = cost;
                result = elevator;
            }
        }

        return result!;
    }
}

class ElevatorScheduler {
    private upRequests: Set<number>;
    private downRequests: Set<number>;

    constructor() {
        this.upRequests = new Set();
        this.downRequests = new Set();
    }

    addRequest(
        floor: number,
        currentFloor: number
    ): void {
        if (floor >= currentFloor) {
            this.upRequests.add(floor);
        } else {
            this.downRequests.add(floor);
        }
    }

    getNextFloor(
        currentFloor: number,
        direction: Direction
    ): number | null {

        if (
            direction === Direction.UP ||
            direction === Direction.IDLE
        ) {
            const candidates = [...this.upRequests]
                .filter(f => f >= currentFloor)
                .sort((a, b) => a - b);

            if (candidates.length > 0) {
                return candidates[0];
            }

            const down = [...this.downRequests]
                .sort((a, b) => b - a);

            if (down.length > 0) {
                return down[0];
            }
        }

        if (direction === Direction.DOWN) {
            const candidates = [...this.downRequests]
                .filter(f => f <= currentFloor)
                .sort((a, b) => b - a);

            if (candidates.length > 0) {
                return candidates[0];
            }

            const up = [...this.upRequests]
                .sort((a, b) => a - b);

            if (up.length > 0) {
                return up[0];
            }
        }

        return null;
    }

    removeRequest(floor: number): void {
        this.upRequests.delete(floor);
        this.downRequests.delete(floor);
    }

    hasPendingRequests(): boolean {
        return (
            this.upRequests.size > 0 ||
            this.downRequests.size > 0
        );
    }

    getMaxFloor(): number {
        return Math.max(
            ...this.upRequests,
            Number.MIN_SAFE_INTEGER
        );
    }

    getMinFloor(): number {
        return Math.min(
            ...this.downRequests,
            Number.MAX_SAFE_INTEGER
        );
    }
}

class Elevator {

    private id: number;

    private currentFloor: number;

    private direction: Direction;

    private state: State;

    private scheduler: ElevatorScheduler;

    private observers:
        ElevatorObserver[];

    constructor(id: number) {

        this.id = id;

        this.currentFloor = 1;

        this.direction = Direction.IDLE;

        this.state = State.IDLE;

        this.scheduler =
            new ElevatorScheduler();

        this.observers = [];
    }

    getId(): number {
        return this.id;
    }

    getCurrentFloor(): number {
        return this.currentFloor;
    }

    getDirection(): Direction {
        return this.direction;
    }

    addObserver(
        observer: ElevatorObserver
    ): void {
        this.observers.push(observer);
    }

    notifyAllObservers(): void {
        for (const observer of this.observers) {
            observer.update(this);
        }
    }

    addExternalRequest(
        request: ExternalRequest
    ): void {
        this.scheduler.addRequest(
            request.getSourceFloor(),
            this.currentFloor
        );
    }

    pressFloor(
        floor: number
    ): void {
        this.scheduler.addRequest(
            floor,
            this.currentFloor
        );
    }

    estimatePickupCost(
        request: ExternalRequest
    ): number {

        const pickupFloor =
            request.getSourceFloor();

        if (
            this.direction === Direction.IDLE
        ) {
            return Math.abs(
                this.currentFloor -
                pickupFloor
            );
        }

        if (
            this.direction === request.getDirection()
        ) {

            if (
                this.direction === Direction.UP &&
                pickupFloor >= this.currentFloor
            ) {
                return pickupFloor -
                    this.currentFloor;
            }

            if (
                this.direction === Direction.DOWN &&
                pickupFloor <= this.currentFloor
            ) {
                return this.currentFloor -
                    pickupFloor;
            }
        }

        return (
            Math.abs(
                this.currentFloor -
                pickupFloor
            ) + 1000
        );
    }

    step(): void {

        const nextFloor =
            this.scheduler.getNextFloor(
                this.currentFloor,
                this.direction
            );

        if (nextFloor === null) {
            this.direction =
                Direction.IDLE;

            this.state =
                State.IDLE;

            return;
        }

        if (
            nextFloor > this.currentFloor
        ) {
            this.direction =
                Direction.UP;

            this.currentFloor++;
        }
        else if (
            nextFloor < this.currentFloor
        ) {
            this.direction =
                Direction.DOWN;

            this.currentFloor--;
        }

        if (
            nextFloor === this.currentFloor
        ) {

            this.scheduler.removeRequest(
                nextFloor
            );

            this.state =
                State.DOOR_OPEN;
        }

        notifyAllObservers();
    }
}

class ElevatorSystem {

    private elevators:
        Map<number, Elevator>;

    private floors: Floor[];

    private strategy:
        DispatchStrategy;

    constructor(
        elevators: Elevator[],
        floors: Floor[]
    ) {

        this.elevators = new Map();

        for (const elevator of elevators) {
            this.elevators.set(
                elevator.getId(),
                elevator
            );
        }

        this.floors = floors;

        this.strategy =
            new LookStrategy();

        for (const floor of floors) {
            for (const elevator of elevators) {
                elevator.addObserver(floor);
            }
        }
    }

    upRequest(
        floor: Floor
    ): void {

        const request =
            floor.pressUp();

        const elevator =
            this.strategy.assignElevator(
                request,
                [...this.elevators.values()]
            );

        elevator.addExternalRequest(
            request
        );
    }

    downRequest(
        floor: Floor
    ): void {

        const request =
            floor.pressDown();

        const elevator =
            this.strategy.assignElevator(
                request,
                [...this.elevators.values()]
            );

        elevator.addExternalRequest(
            request
        );
    }

    pressButtonInElevator(
        elevatorId: number,
        floor: number
    ): void {

        const elevator =
            this.elevators.get(
                elevatorId
            );

        elevator?.pressFloor(
            floor
        );
    }

    public tick(): void {
        for (const elevator of [... this.elevators.values()]) {
            elevator.step();
        }
    }
}

const system = new ElevatorSystem(...);

// every second
setInterval(() => {
    system.tick();
}, 1000);


ElevatorSystem
├── Elevator (map<id, elevator>)
│ ├── currFloor
│ ├── direction
│ ├── state
│ ├── ElevatorScheduler
│ └── ElevatorObserver
├── Floor (observer)
│ ├── floor_number
│ └── elevatorDisplay (map<id, [floor, direction]>)
├── LookDispatchStrategy (assignElevator)
│ └── dispatchStrategy
├── ExternalRequest
