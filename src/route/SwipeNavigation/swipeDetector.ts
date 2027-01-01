const MIN_TURN_DISTANCE = 4; // px, less than this is only noise
const MIN_EVENT_MS = 8;
const SLOW_RATIO = 0.4; // slower than 40% of the top speed: the swipe is coasting
const FASTER_RATIO = 2;
const FASTER_MARGIN = 0.3; // px per ms
const FASTER_EVENTS = 2; // one fast event can be a mistake

export const createSwipeDetector = () => {
  let direction = 0;
  let topSpeed = 0;
  let lowSpeed = 0;
  let fasterEvents = 0;
  let lastTime = 0;

  const reset = () => {
    direction = 0;
    topSpeed = 0;
    lowSpeed = 0;
    fasterEvents = 0;
  };

  // call it with every event, true means this event belongs to a new swipe
  const isNewSwipe = (event: WheelEvent): boolean => {
    // a busy page gets a few events as one big event, so look at the speed, not the distance
    const elapsed = Math.max(event.timeStamp - lastTime, MIN_EVENT_MS);
    lastTime = event.timeStamp;
    const distance = Math.abs(event.deltaX);
    const speed = distance / elapsed;

    let isTurned = false;
    if (distance >= MIN_TURN_DISTANCE) {
      const newDirection = Math.sign(event.deltaX);
      isTurned = direction !== 0 && newDirection !== direction;
      direction = newDirection;
    }

    const isCoasting = lowSpeed < topSpeed * SLOW_RATIO;
    const isFaster = speed > lowSpeed * FASTER_RATIO + FASTER_MARGIN;
    fasterEvents = isCoasting && isFaster ? fasterEvents + 1 : 0;

    if (isTurned || fasterEvents >= FASTER_EVENTS) {
      topSpeed = speed;
      lowSpeed = speed;
      fasterEvents = 0;
      return true;
    }
    if (!isCoasting && speed > topSpeed) {
      topSpeed = speed;
      lowSpeed = speed;
    }
    lowSpeed = Math.min(lowSpeed, speed);
    return false;
  };

  return { isNewSwipe, reset };
};
