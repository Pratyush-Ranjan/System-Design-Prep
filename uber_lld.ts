enum VehicleType {
  SUV = "SUV",
  SEDAN = "SEDAN",
  HATCHBACK = "HATCHBACK",
}
enum ProductType {
  UBER_GO = "UBER_GO",
  UBER_BLACK = "UBER_BLACK",
  UBER_SHARE = "UBER_SHARE",
}
enum RideStatus {
  BOOKED,
  CANCELLED,
  DRIVER_ARRIVED,
  STARTED,
  COMPLETED,
}
class Location {
  constructor(
    public latitude: number,
    public longitude: number,
  ) {}
}
class Rider {
  rideHistory: Ride[] = [];
  constructor(
    public id: string,
    public name: string,
  ) {}
}
class Vehicle {
  constructor(
    public vehicleNo: string,
    public vehicleType: VehicleType,
    public products: ProductType[],
  ) {}
}
class Driver {
  rideHistory: Ride[] = [];
  private inRide = false;
  constructor(
    public id: string,
    public name: string,
    public vehicle: Vehicle,
    public location: Location,
  ) {}
  isAvailable() {
    return !this.inRide;
  }
  markBusy() {
    this.inRide = true;
  }
  markAvailable() {
    this.inRide = false;
  }
}

interface DriverAssignmentStrategy {
  getDriver(drivers: Driver[]): Driver | null;
}
class NearestDriverStrategy implements DriverAssignmentStrategy {
  getDriver(ds: Driver[], src: Location) {
    return ds.length ? ds[0] : null;
  }
}

class DriverService {
  private driverMap = new Map<string, Driver>();
  private drivers: Driver[] = [];
  constructor(private strategy: DriverAssignmentStrategy) {}
  addNewDriver(id: string, name: string, v: Vehicle, l: Location) {
    const d = new Driver(id, name, v, l);
    this.driverMap.set(id, d);
    this.drivers.push(d);
  }
    public getDriver(
      pickupLocation: Location,
      productType: ProductType,
  ): Driver | null {
  
      const nearbyDrivers = this.getDriversWithinRadius(
          pickupLocation,
          5, // 5 km radius
      );
  
      const eligibleDrivers: Driver[] = [];
  
      for (const driver of nearbyDrivers) {
  
          if (
              driver.isAvailable() &&
              driver.vehicle.products.includes(productType)
          ) {
              eligibleDrivers.push(driver);
          }
      }
  
      return this.strategy.getDriver(
          eligibleDrivers,
          pickupLocation,
      );
  }
    private getDriversWithinRadius(
      pickupLocation: Location,
      radius: number,
  ): Driver[] {
  
      const result: Driver[] = [];
  
      for (const driver of this.drivers) {
  
          const distance = this.findDistance(
              pickupLocation,
              driver.location,
          );
  
          if (distance <= radius) {
              result.push(driver);
          }
      }
  
      return result;
  }
}

interface Product {
  getBaseFare(): number;
  getPerKmPrice(): number;
  getPerMinPrice(): number;
}
class UberGo implements Product {
  getBaseFare() {
    return 100;
  }
  getPerKmPrice() {
    return 8;
  }
  getPerMinPrice() {
    return 5;
  }
}
class UberShare implements Product {
  getBaseFare() {
    return 50;
  }
  getPerKmPrice() {
    return 6;
  }
  getPerMinPrice() {
    return 4;
  }
}
class UberBlack implements Product {
  getBaseFare() {
    return 150;
  }
  getPerKmPrice() {
    return 12;
  }
  getPerMinPrice() {
    return 8;
  }
}

interface PricingStrategy {
    calculateFare(
        product: Product,
        distance: number,
        duration: number,
    ): number;
}
class NormalPricingStrategy implements PricingStrategy {

    calculateFare(
        product: Product,
        distance: number,
        duration: number,
    ): number {

        return (
            product.getBaseFare()
            + distance * product.getPerKmPrice()
            + duration * product.getPerMinPrice()
        );
    }
}
class NightPricingStrategy implements PricingStrategy {

    constructor(
        private multiplier = 1.25,
    ) {}

    calculateFare(
        product: Product,
        distance: number,
        duration: number,
    ): number {

        const normalFare =
            product.getBaseFare()
            + distance * product.getPerKmPrice()
            + duration * product.getPerMinPrice();

        return normalFare * this.multiplier;
    }
}
class SurgePricingStrategy implements PricingStrategy {

    constructor(
        private surgeMultiplier: number,
    ) {}

    calculateFare(
        product: Product,
        distance: number,
        duration: number,
    ): number {

        const normalFare =
            product.getBaseFare()
            + distance * product.getPerKmPrice()
            + duration * product.getPerMinPrice();

        return normalFare * this.surgeMultiplier;
    }
}

class Fare {
  createdAt = new Date();
  constructor(
    public id: string,
    public src: Location,
    public dest: Location,
    public product: ProductType,
    public amount: number,
    public rider: Rider,
  ) {}
}

class FareEstimationService {

    private blockedFares = new Map<string, Fare>();

    private productRegistry = new Map<ProductType, Product>([
        [ProductType.UBER_GO, new UberGo()],
        [ProductType.UBER_SHARE, new UberShare()],
        [ProductType.UBER_BLACK, new UberBlack()],
    ]);

    constructor(
        private pricingStrategy: PricingStrategy,
        private fareTTL: number = 120000, // 120 seconds
    ) {
        setInterval(() => this.cleanFares(), 1000);
    }

    public getEstimatedFare(
        src: Location,
        dest: Location,
    ): Map<ProductType, number> {

        const distance = this.findDistance(src, dest);
        const duration = this.findDuration(src, dest);

        const estimatedFares = new Map<ProductType, number>();

        for (const [productType, product] of this.productRegistry) {

            const fare = this.pricingStrategy.calculateFare(
                product,
                distance,
                duration,
            );

            estimatedFares.set(productType, fare);
        }

        return estimatedFares;
    }

    public chooseRide(
        fareId: string,
        productType: ProductType,
        src: Location,
        dest: Location,
        rider: Rider,
        amount: number,
    ): Fare {

        const fare = new Fare(
            fareId,
            src,
            dest,
            productType,
            amount,
            rider,
        );

        this.blockedFares.set(fareId, fare);

        return fare;
    }

    private cleanFares(): void {

        const currentTime = Date.now();

        for (const [fareId, fare] of this.blockedFares) {

            if (
                currentTime - fare.createdAt.getTime() >
                this.fareTTL
            ) {
                this.blockedFares.delete(fareId);
            }
        }
    }

    public getFare(fareId: string): Fare | undefined {

        return this.blockedFares.get(fareId);
    }

    public removeFare(fareId: string): void {

        this.blockedFares.delete(fareId);
    }

    private findDistance(
        src: Location,
        dest: Location,
    ): number {

        // Call Maps Service
        return 12;
    }

    private findDuration(
        src: Location,
        dest: Location,
    ): number {

        // Call Maps Service
        return 25;
    }
}

class Ride {
  constructor(
    public id: string,
    public src: Location,
    public dest: Location,
    public fare: number,
    public rider: Rider,
    public driver: Driver,
    public status: RideStatus,
  ) {}
  setStatus(s: RideStatus) {
    this.status = s;
  }
}

class NotificationService {
  notifyRider(r: Rider, m: string) {
    console.log(m);
  }
  notifyDriver(d: Driver, m: string) {
    console.log(m);
  }
}

class RideService {
  private rides = new Map<string, Ride>();
  constructor(
    private ds: DriverService,
    private fs: FareEstimationService,
    private ns: NotificationService,
  ) {}
  bookRide(fid: string) {
    const f = this.fs.getFare(fid);
    if (!f) throw Error("Fare expired");
    const dr = this.ds.getDriver(f.src, f.product);
    if (!dr) throw Error("No driver");
    const ride = new Ride(
      "ride-" + Date.now(),
      f.src,
      f.dest,
      f.amount,
      f.rider,
      dr,
      RideStatus.BOOKED,
    );
    dr.markBusy();
    f.rider.rideHistory.push(ride);
    dr.rideHistory.push(ride);
    this.rides.set(ride.id, ride);
    return ride;
  }
  startRide(r: Ride) {
    r.setStatus(RideStatus.STARTED);
    ns.notifyRider(r.rider, "Ride Started");
    ns.notifyDriver(r.driver, "Ride Started");
  }
  completeRide(r: Ride) {
    r.setStatus(RideStatus.COMPLETED);
    r.driver.markAvailable();
  }
  cancelRide(r: Ride) {
    r.setStatus(RideStatus.CANCELLED);
    r.driver.markAvailable();
  }
}


RiderService (To book/cancel/start/complete Ride)
|- Ride
|- DriverService (To maintain list of driver and get driver, mark available/unavailable)
   |- Driver (Vehicle, Location)
   |- DriverAssignmentStartegy
|- FareEstimationService (To get src->dest product wise price estimation, To block fare)
   |- Fare
   |- ProductRegistry (map<product_type, product class for basic fare>)
   |- PricingStrategy (normal, night, surge)
|- NotificationService
|_ Rider
