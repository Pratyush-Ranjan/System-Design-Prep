enum Role {
    VIEWER,
    EDITOR,
    OWNER
}
interface DocumentObserver {
    update(operation: Operation): void;
}
class User implements DocumentObserver {

    constructor(
        private readonly id: string,
        private readonly name: string
    ) {}

    getId(): string {
        return this.id;
    }

    getName(): string {
        return this.name;
    }

    update(operation: Operation): void {
        console.log(
            `${this.name} notified: ${operation.getDescription()}`
        );
    }
}
class DocumentPermission {

    constructor(
        private readonly user: User,
        private readonly role: Role
    ) {}

    getUser(): User {
        return this.user;
    }

    getRole(): Role {
        return this.role;
    }
}
interface DocumentElement {
    getId(): string;
    render(): string;
}
class TextElement implements DocumentElement {

    constructor(
        private readonly id: string,
        private text: string
    ) {}

    getId(): string {
        return this.id;
    }

    updateText(text: string): void {
        this.text = text;
    }

    render(): string {
        return this.text;
    }
}
class ImageElement implements DocumentElement {

    constructor(
        private readonly id: string,
        private readonly imageUrl: string
    ) {}

    getId(): string {
        return this.id;
    }

    render(): string {
        return `[IMAGE:${this.imageUrl}]`;
    }
}
class Document {

    private elements: DocumentElement[] = [];

    private observers: DocumentObserver[] = [];

    private permissions:
        Map<string, DocumentPermission> = new Map();

    grantAccess(
        user: User,
        role: Role
    ): void {

        this.permissions.set(
            user.getId(),
            new DocumentPermission(
                user,
                role
            )
        );

        this.observers.push(user);
    }

    getRole(
        userId: string
    ): Role | undefined {

        return this.permissions
            .get(userId)
            ?.getRole();
    }

    addElement(
        element: DocumentElement
    ): void {

        this.elements.push(element);
    }

    removeElement(
        elementId: string
    ): void {

        this.elements =
            this.elements.filter(
                e => e.getId() !== elementId
            );
    }

    getElement(
        elementId: string
    ): DocumentElement | undefined {

        return this.elements.find(
            e => e.getId() === elementId
        );
    }

    notify(
        operation: Operation
    ): void {

        for(const observer of this.observers){
            observer.update(operation);
        }
    }

    render(): string {

        return this.elements
            .map(
                e => e.render()
            )
            .join("\n");
    }
}
interface Operation {

    execute(
        document: Document
    ): void;

    getDescription(): string;
}
class AddTextOperation
implements Operation {

    constructor(
        private readonly id: string,
        private readonly text: string
    ) {}

    execute(
        document: Document
    ): void {

        document.addElement(
            new TextElement(
                this.id,
                this.text
            )
        );
    }

    getDescription(): string {
        return "Added text";
    }
}
class AddImageOperation
implements Operation {

    constructor(
        private readonly id: string,
        private readonly imageUrl: string
    ) {}

    execute(
        document: Document
    ): void {

        document.addElement(
            new ImageElement(
                this.id,
                this.imageUrl
            )
        );
    }

    getDescription(): string {
        return "Added image";
    }
}
class DeleteElementOperation
implements Operation {

    constructor(
        private readonly elementId: string
    ) {}

    execute(
        document: Document
    ): void {

        document.removeElement(
            this.elementId
        );
    }

    getDescription(): string {
        return "Deleted element";
    }
}
class Version {

    constructor(
        public readonly versionNumber: number,
        public readonly timestamp: Date,
        public readonly description: string
    ) {}
}
class VersionManager {

    private versions: Version[] = [];

    addVersion(
        description: string
    ): void {

        this.versions.push(
            new Version(
                this.versions.length + 1,
                new Date(),
                description
            )
        );
    }

    getHistory(): Version[] {
        return this.versions;
    }
}
interface PersistenceStrategy {
    save(document: Document): void;
}
class FileStorageStrategy
implements PersistenceStrategy {

    save(
        document: Document
    ): void {

        console.log(
            "Saving to file"
        );

        console.log(
            document.render()
        );
    }
}
class DBStorageStrategy
implements PersistenceStrategy {

    save(
        document: Document
    ): void {

        console.log(
            "Saving to database"
        );

        console.log(
            document.render()
        );
    }
}
class DocumentEditor {

    constructor(
        private readonly document: Document,
        private readonly versionManager: VersionManager,
        private persistenceStrategy:
            PersistenceStrategy
    ) {}

    executeOperation(
        user: User,
        operation: Operation
    ): void {

        const role =
            this.document.getRole(
                user.getId()
            );

        if(
            role !== Role.OWNER &&
            role !== Role.EDITOR
        ){
            throw new Error(
                "Permission denied"
            );
        }

        operation.execute(
            this.document
        );

        this.versionManager.addVersion(
            operation.getDescription()
        );

        this.document.notify(
            operation
        );
    }

    render(): void {

        console.log(
            this.document.render()
        );
    }

    save(): void {

        this.persistenceStrategy.save(
            this.document
        );
    }
}

const document = new Document();

const versionManager = new VersionManager();

const editor = new DocumentEditor(document, versionManager, new DBStorageStrategy());

const pratyush = new User("1", "Pratyush");

const rahul = new User("2", "Rahul");

document.grantAccess(pratyush, Role.OWNER);

document.grantAccess(rahul, Role.EDITOR);

editor.executeOperation(
    pratyush,
    new AddTextOperation(
        "txt1",
        "Hello World"
    )
);

editor.executeOperation(
    rahul,
    new AddImageOperation(
        "img1",
        "gokwik.png"
    )
);

editor.render();
editor.save();
console.log(versionManager.getHistory());

DocEditor
├── User (observer for document)
├── Document
│ ├── DocElement (array) [textElement, imageElement]
│ └── DocPermission (user,role)
├── Operation
│ ├── addTextOperation
│ ├── addImageOperation
│ └── deleteOperation
├── persistantStrategy
│ ├── savetoFile
│ └── savetoDB
└── VersionManager
