const gulp = require('gulp');
const zip = require('gulp-zip');

/**
 * 打包public
 */
gulp.task('public', function () {
    return gulp.src(['public/**'])
        .pipe(gulp.dest('dist/public'));
});

/**
 * 打包其他文件
 */
gulp.task('others', function () {
    return gulp.src(['package.json', 'package-lock.json'])
        .pipe(gulp.dest('dist'));
});

gulp.task('build', gulp.parallel('public', 'others'))
