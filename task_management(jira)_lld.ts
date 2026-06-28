export enum Priority { LOW="LOW", MEDIUM="MEDIUM", HIGH="HIGH" }
export enum ActivityType { CREATED, STATUS_CHANGED, ASSIGNEE_CHANGED, COMMENT_ADDED }

export interface TaskState{
  getName():string;
  canMoveTo(next:TaskState):boolean;
}
export class TodoState implements TaskState{
  getName(){return "TODO";}
  canMoveTo(next:TaskState){return next instanceof InProgressState;}
}
export class InProgressState implements TaskState{
  getName(){return "IN_PROGRESS";}
  canMoveTo(next:TaskState){return next instanceof ReviewState || next instanceof TodoState;}
}
export class ReviewState implements TaskState{
  getName(){return "IN_REVIEW";}
  canMoveTo(next:TaskState){return next instanceof DoneState || next instanceof InProgressState;}
}
export class DoneState implements TaskState{
  getName(){return "DONE";}
  canMoveTo(_:TaskState){return false;}
}

export class User{
  constructor(public readonly id:string, public readonly name:string){}
}

export class Comment{
  constructor(
    public readonly id:string,
    public readonly text:string,
    public readonly author:User,
    public readonly createdAt:Date=new Date()
  ){}
}

export class Activity{
  constructor(
    public readonly type:ActivityType,
    public readonly description:string,
    public readonly createdAt:Date=new Date()
  ){}
}

export class Notification{
  constructor(public readonly message:string, public readonly time:Date=new Date()){}
}

export interface NotificationObserver{
  update(notification:Notification):void;
}

export class EmailNotifier implements NotificationObserver{
  update(n:Notification){ console.log("[EMAIL]",n.message); }
}
export class PushNotifier implements NotificationObserver{
  update(n:Notification){ console.log("[PUSH]",n.message); }
}


export class NotificationService{
  private observers: NotificationObserver[] = [];

  register(observer: NotificationObserver){
    this.observers.push(observer);
  }

  unregister(observer: NotificationObserver){
    this.observers = this.observers.filter(o => o !== observer);
  }

  notify(message: string){
    const notification = new Notification(message);
    for(const observer of this.observers){
      observer.update(notification);
    }
  }
}

export class Task{
  private state:TaskState=new TodoState();
  private assignee?:User;
  private parent?:Task;
  private readonly subtasks:Task[]=[];
  private readonly comments:Comment[]=[];
  private readonly tags:Set<string>=new Set();
  private readonly activities:Activity[]=[];
  private notificationService?: NotificationService;

  constructor(
    public readonly id:string,
    private title:string,
    private description:string,
    private dueDate:Date,
    private priority:Priority
  ){
    this.activities.push(new Activity(ActivityType.CREATED,"Task created"));
  }

  getTitle(){return this.title;}
  getPriority(){return this.priority;}
  getStatus(){return this.state.getName();}
  getAssignee(){return this.assignee;}
  getActivities(){return [...this.activities];}
  getSubTasks(){return [...this.subtasks];}

  setNotificationService(service: NotificationService){
    this.notificationService = service;
  }

  private notify(msg:string){
    this.notificationService?.notify(msg);
  }

  assign(user:User){
    this.assignee=user;
    this.activities.push(new Activity(ActivityType.ASSIGNEE_CHANGED,`Assigned to ${user.name}`));
    this.notify(`Task '${this.title}' assigned to ${user.name}`);
  }

  addTag(tag:string){this.tags.add(tag);}
  removeTag(tag:string){this.tags.delete(tag);}

  addComment(comment:Comment){
    this.comments.push(comment);
    this.activities.push(new Activity(ActivityType.COMMENT_ADDED,"Comment added"));
    this.notify(`New comment on '${this.title}'`);
  }

  addSubTask(task:Task){
    task.parent=this;
    this.subtasks.push(task);
  }

  updateStatus(next:TaskState){
    if(!this.state.canMoveTo(next))
      throw new Error(`Invalid transition ${this.state.getName()} -> ${next.getName()}`);

    if(next instanceof DoneState &&
       this.subtasks.some(t=>t.getStatus()!=="DONE"))
      throw new Error("All subtasks must complete first");

    const old=this.state.getName();
    this.state=next;
    this.activities.push(new Activity(ActivityType.STATUS_CHANGED,`${old} -> ${next.getName()}`));
    this.notify(`Task '${this.title}' moved to ${next.getName()}`);

    if(this.parent) this.parent.tryAutoComplete();
  }

  private tryAutoComplete(){
    if(this.subtasks.length===0) return;
    if(this.subtasks.every(t=>t.getStatus()==="DONE") &&
       !(this.state instanceof DoneState)){
      this.state=new DoneState();
      this.activities.push(new Activity(ActivityType.STATUS_CHANGED,"Auto completed"));
      this.notify(`Parent task '${this.title}' auto completed`);
      if(this.parent) this.parent.tryAutoComplete();
    }
  }
}

export class TaskList{
  private readonly tasks:Task[]=[];
  constructor(public readonly id:string, public readonly name:string){}
  addTask(task:Task){this.tasks.push(task);}
  getTasks(){return [...this.tasks];}
}

export type FilterCriteria={
  status?:string;
  priority?:Priority;
  assigneeId?:string;
};

export class TaskFilter{
  filter(tasks:Task[],c:FilterCriteria){
    return tasks.filter(t=>
      (!c.status || t.getStatus()===c.status) &&
      (!c.priority || t.getPriority()===c.priority) &&
      (!c.assigneeId || t.getAssignee()?.id===c.assigneeId)
    );
  }
}

export class TaskManagementSystem{
  private readonly users=new Map<string,User>();
  private readonly taskLists=new Map<string,TaskList>();
  private readonly filter=new TaskFilter();

  addUser(user:User){this.users.set(user.id,user);}
  addTaskList(list:TaskList){this.taskLists.set(list.id,list);}
  getUser(id:string){return this.users.get(id);}
  getTaskList(id:string){return this.taskLists.get(id);}
  filterTasks(listId:string,c:FilterCriteria){
    return this.filter.filter(this.taskLists.get(listId)?.getTasks()??[],c);
  }
}


Task Management
├── Users (map<id, user>)
├── Task (TaskList)
│ ├── Comments
│ ├── Parent task
│ ├── Sub-task
│ ├── TaskState (todo, in-progress, review, done) (canmoveto next state)
│ └── NotificationService (observer)
└── TaskFilter (filtercriteria)
