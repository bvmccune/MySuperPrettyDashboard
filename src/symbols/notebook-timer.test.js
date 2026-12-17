const {notebookTimer}=require('./notebook-timer');
afterEach(()=>jest.useRealTimers());
test('native wakeup runs once even when React timers resume later',async()=>{
 jest.useFakeTimers();
 const run=jest.fn(),timer=notebookTimer({waitForNotebookIdle:async()=>true});
 timer.schedule(run,3500);await Promise.resolve();
 expect(run).toHaveBeenCalledTimes(1);
 jest.advanceTimersByTime(4000);expect(run).toHaveBeenCalledTimes(1);
});
test('cancelled callbacks cannot resume a stale notebook job',async()=>{
 jest.useFakeTimers();
 const run=jest.fn(),timer=notebookTimer({waitForNotebookIdle:async()=>true});
 timer.unschedule(timer.schedule(run,900));await Promise.resolve();
 jest.advanceTimersByTime(4000);expect(run).not.toHaveBeenCalled();
});
