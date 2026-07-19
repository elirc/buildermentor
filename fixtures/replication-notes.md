# Notes on Database Replication

<!-- page: 1 -->

## Leader-follower replication

Replication means keeping a copy of the same data on multiple machines connected via a network. The most common approach is leader-based replication: one replica is designated the leader, and writes must be sent to it. The other replicas, known as followers, consume the leader's replication log and apply the same writes in the same order. Reads can be served by any replica, which makes leader-follower replication attractive for read-heavy workloads.

Synchronous replication means the leader waits for a follower to confirm the write before reporting success to the client. This guarantees the follower has an up-to-date copy, but a slow or failed follower can block all writes. Asynchronous replication lets the leader proceed without waiting, which is faster but means recent writes can be lost if the leader fails before followers catch up. In practice most systems use asynchronous or semi-synchronous replication and accept a window of potential data loss, which should be stated explicitly in any design review.

Failover is the hard part of leader-based replication. When the leader dies, one follower must be promoted, clients must be rerouted, and the old leader must be prevented from coming back and accepting writes as if nothing happened — the dreaded split brain. Fencing tokens and epoch numbers are the standard defense: any write carrying a stale epoch is rejected by the storage layer.

## Replication lag and read consistency

With asynchronous replication, a follower may lag behind the leader by seconds under load. An application that writes to the leader and immediately reads from a follower may not see its own write. This violation is jarring for users: they submit a comment, refresh the page, and the comment is gone. Read-your-writes consistency fixes this by routing a user's reads to the leader for a short window after they write, or by tracking the timestamp of the user's last write and only serving reads from followers that have caught up to that timestamp.

Monotonic reads are a related guarantee: a user who reads from a fresh replica and then from a stale one may see time go backwards. Routing each user's reads to the same replica (for example by hashing the user id) prevents this anomaly.

## Sharding and partition keys

When a dataset outgrows a single machine you must partition, or shard, the data across nodes. The choice of shard key determines whether load spreads evenly. A poor key — say, sharding a social network's posts by celebrity author id — produces hot partitions where one node melts while others idle. Good keys have high cardinality and access patterns that spread across the keyspace. Hash-based sharding spreads load but destroys range queries; range-based sharding preserves them but risks hotspots. Resharding a live system requires moving data while serving traffic, typically via consistent hashing or a lookup service that maps key ranges to nodes.

<!-- page: 2 -->

## Caching interactions

Replication and caching interact in subtle ways. A cache-aside read that misses and loads from a lagging follower can populate the cache with stale data that outlives the lag itself. The standard mitigations are versioned cache keys, short TTLs on hot entries, and invalidation events emitted from the leader's replication stream. The thundering herd problem appears when a popular key expires and hundreds of requests simultaneously miss and hammer the database; request coalescing or probabilistic early refresh prevents the stampede.
