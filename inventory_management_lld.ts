enum ProductCategory {
    FOOD,
    CLOTHING,
    ELECTRONICS,
    UTENSILS,
}

class Product {

    constructor(

        public sku: string,

        public name: string,

        public description: string,

        public price: number,

        public category: ProductCategory,

    ) {}

}

class ProductService {

    public productMap =
        new Map<string, Product>();

    public categoryMap =
        new Map<
            ProductCategory,
            Set<string>
        >();

    addProduct(
        product: Product,
    ) {

        this.productMap.set(
            product.sku,
            product,
        );

        if (
            !this.categoryMap.has(
                product.category,
            )
        ) {

            this.categoryMap.set(
                product.category,
                new Set(),
            );

        }

        this.categoryMap
            .get(product.category)!
            .add(product.sku);

    }

    updateProduct(
        product: Product,
    ) {

        this.productMap.set(
            product.sku,
            product,
        );

    }

    getProduct(
        sku: string,
    ) {

        return this.productMap.get(
            sku,
        );

    }

    getProductsByCategory(
        category: ProductCategory,
    ): Product[] {

        const result: Product[] = [];

        const skus =
            this.categoryMap.get(category);

        if (!skus)
            return result;

        for (const sku of skus) {

            result.push(
                this.productMap.get(sku)!,
            );

        }

        return result;

    }

}

class InventoryItem {

    constructor(

        public sku: string,

        public quantity: number,

        public reservedQuantity: number = 0,

    ) {}

  getAvailableQuantity(): number {

        return this.quantity - this.reservedQuantity;

    }

}

class Inventory {

    public inventoryItems =
        new Map<
            string,
            InventoryItem
        >();

    addStock(
        sku: string,
        quantity: number,
    ) {

        if (
            !this.inventoryItems.has(
                sku,
            )
        ) {

            this.inventoryItems.set(

                sku,

                new InventoryItem(
                    sku,
                    0,
                ),

            );

        }

        const item =
            this.inventoryItems.get(
                sku,
            )!;

        item.quantity += quantity;

    }

    removeStock(
        sku: string,
        quantity: number,
    ) {

        const item =
            this.inventoryItems.get(
                sku,
            );

        if (!item)
            throw new Error(
                "Product not found",
            );

        if (
            item.quantity -
            item.reservedQuantity <
            quantity
        ) {

            throw new Error(
                "Insufficient stock",
            );

        }

        item.quantity -= quantity;

    }

    getInventoryItem(
        sku: string,
    ) {

        return this.inventoryItems.get(
            sku,
        );

    }

    getAllInventory() {

        return this.inventoryItems;

    }

}

class InventoryService {

    reserveStock(
        inventory: Inventory,
        sku: string,
        quantity: number,
    ) {

        const item =
            inventory.getInventoryItem(sku);

        if (!item)
            throw new Error("Product not found");

        if (
            item.getAvailableQuantity()
            < quantity
        ) {

            throw new Error(
                "Insufficient stock"
            );

        }

        item.reservedQuantity += quantity;

    }

    releaseStock(
        inventory: Inventory,
        sku: string,
        quantity: number,
    ) {

        const item =
            inventory.getInventoryItem(sku);

        if (!item)
            throw new Error("Product not found");

        item.reservedQuantity -= quantity;

    }

    confirmStock(
        inventory: Inventory,
        sku: string,
        quantity: number,
    ) {

        const item =
            inventory.getInventoryItem(sku);

        if (!item)
            throw new Error("Product not found");

        item.reservedQuantity -= quantity;

        item.quantity -= quantity;

    }

    transferStock(
        source: Inventory,
        destination: Inventory,
        sku: string,
        quantity: number,
    ) {

        source.removeStock(
            sku,
            quantity,
        );

        destination.addStock(
            sku,
            quantity,
        );

    }

    hasStock(
        inventory: Inventory,
        sku: string,
        quantity: number,
    ): boolean {

        const item =
            inventory.getInventoryItem(sku);

        if (!item)
            return false;

        return (
            item.getAvailableQuantity()
            >= quantity
        );

    }
}

class Location {

    constructor(

        public latitude: number,

        public longitude: number,

    ) {}

}

interface RestockStrategy {

    getRestockQuantity(

        sku: string,

        currentQuantity: number,

    ): number;

}

class ThresholdRestockStrategy
implements RestockStrategy {

    constructor(

        public threshold: number,

        public refillQuantity: number,

    ) {}

    getRestockQuantity(

        sku: string,

        currentQuantity: number,

    ): number {

        if(currentQuantity <= this.threshold)

            return this.refillQuantity;

        return 0;

    }

}

class WeeklyRestockStrategy
implements RestockStrategy {

    constructor(

        public refillQuantity: number,

    ) {}

    getRestockQuantity(

        sku: string,

        currentQuantity: number,

    ): number {

        /*
            Every weekly run,
            replenish fixed quantity
        */

        return this.refillQuantity;

    }

}

class Warehouse {

    public inventory: Inventory;

    constructor(

        public id: string,

        public name: string,

        public location: Location,

        public restockStrategy: RestockStrategy,

    ){

        this.inventory = new Inventory();

    }

    restockProducts(

        inventoryService: InventoryService,

    ){

        const inventoryItems =

            this.inventory.getAllInventory();

        for(

            const [sku,item]

            of

            inventoryItems

        ){

            const qty =

                this.restockStrategy
                    .getRestockQuantity(

                        sku,

                        item.quantity,

                    );

            if(qty > 0){

                inventoryService.addStock(

                    this.inventory,

                    sku,

                    qty,

                );

            }
        }
    }
}

interface NearestWarehouseStrategy {

    getNearestWarehouse(

        warehouses: Warehouse[],

        inventoryService: InventoryService,

        userLocation: Location,

        sku: string,

        quantity: number,

    ): Warehouse | null;

}


class GoogleMapNearestWarehouseStrategy
implements NearestWarehouseStrategy {

    getNearestWarehouse(

        warehouses: Warehouse[],

        inventoryService: InventoryService,

        userLocation: Location,

        sku: string,

        quantity: number,

    ): Warehouse | null {

        let nearestWarehouse: Warehouse | null = null;

        let minimumDistance = Number.MAX_VALUE;

        for(const warehouse of warehouses){

            if(

                !inventoryService.hasStock(

                    warehouse.inventory,

                    sku,

                    quantity,

                )

            ){

                continue;

            }

            const distance =

                this.findDistance(

                    userLocation,

                    warehouse.location,

                );

            if(distance < minimumDistance){

                minimumDistance = distance;

                nearestWarehouse = warehouse;

            }

        }

        return nearestWarehouse;

    }

    private findDistance(

        source: Location,

        destination: Location,

    ): number {

        /*
            Google Maps API

            Haversine Formula

            etc.
        */

        return 10;

    }

}

class WarehouseService {

    public warehouseMap =
        new Map<string, Warehouse>();

    constructor(

        public inventoryService: InventoryService,

        public nearestWarehouseStrategy:
            NearestWarehouseStrategy,

    ){}

    addWarehouse(

        warehouse: Warehouse,

    ){

        this.warehouseMap.set(

            warehouse.id,

            warehouse,

        );

    }

    removeWarehouse(

        warehouseId: string,

    ){

        this.warehouseMap.delete(

            warehouseId,

        );

    }

    getWarehouse(

        warehouseId: string,

    ){

        return this.warehouseMap.get(

            warehouseId,

        );

    }

    getAllWarehouses(){

        return Array.from(

            this.warehouseMap.values(),

        );

    }


    getNearestWarehouse(

        userLocation: Location,

        sku: string,

        quantity: number,

    ){

        return this.nearestWarehouseStrategy
            .getNearestWarehouse(

                this.getAllWarehouses(),

                this.inventoryService,

                userLocation,

                sku,

                quantity,

            );

    }

}
