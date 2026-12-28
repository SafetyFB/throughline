<script lang="ts">
  /** Three dots moving in turn: the learner is waiting for this, and it is being worked on. Always beside words. */
</script>

<span class="live-dots" aria-hidden="true"><i></i><i></i><i></i></span>

<style>
  .live-dots {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
  }

  i {
    width: 0.4rem;
    height: 0.4rem;
    border-radius: 50%;
    background: var(--accent);
    animation: live-dots 1.2s var(--ease-in-out) infinite;
  }

  i:nth-child(2) {
    animation-delay: 0.15s;
  }

  i:nth-child(3) {
    animation-delay: 0.3s;
  }

  @keyframes live-dots {
    0%, 60%, 100% {
      opacity: 0.55;
      translate: 0 0.1rem;
    }
    30% {
      opacity: 1;
      translate: 0 -0.2rem;
    }
  }
</style>
