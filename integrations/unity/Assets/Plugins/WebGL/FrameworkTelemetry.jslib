mergeInto(LibraryManager.library, {
  AIGFReport: function(x,y,z,driving,canEnter,mission,credits) {
    window.__aigfUnity = {ready:true,x:x,y:y,z:z,driving:!!driving,canEnter:!!canEnter,mission:mission,credits:credits};
  }
});
