"""Work shared out among the machine's processors."""
import multiprocessing
import os
from collections.abc import Callable, Sequence

_work: Callable | None = None


def shared_out[Job, Result](work: Callable[[Job], Result], jobs: Sequence[Job]) -> list[Result]:
    """Does each job, several at once, and gives what each came to, in order. Workers start as copies of this process, so `work` may hold anything."""
    global _work
    _work = work
    if "fork" not in multiprocessing.get_all_start_methods() or len(jobs) < 2:
        return [work(job) for job in jobs]
    with multiprocessing.get_context("fork").Pool(os.cpu_count()) as pool:
        return pool.map(_do, jobs, chunksize=max(len(jobs) // (os.cpu_count() * 8), 1))


def _do(job: object) -> object:
    return _work(job)
