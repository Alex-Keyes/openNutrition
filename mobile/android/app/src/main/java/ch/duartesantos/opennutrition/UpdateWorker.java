package ch.duartesantos.opennutrition;

import android.content.Context;
import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

/** The background look at the project site: tells the person once when a newer build is out. */
public class UpdateWorker extends Worker {

    public UpdateWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        try {
            Updates.Release r = Updates.fetch();
            if (Updates.isNewer(getApplicationContext(), r)) Updates.notifyOnce(getApplicationContext(), r);
            return Result.success();
        } catch (Updates.UpdateException e) {
            // the next run asks again
            return Result.success();
        }
    }
}
