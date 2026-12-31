package io.github.lucasssoh.boussole.core.learn;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.lucasssoh.boussole.format.model.Course;
import io.github.lucasssoh.boussole.format.model.block.Block;
import java.util.Map;
import org.junit.jupiter.api.Test;

class CourseQuestionsTest {

    @Test
    void everyQuestionIsUnderItsIdAsFindHasIt() {
        for (Course course : new ExampleContentRepository().courses()) {
            Map<String, Block> questions = CourseQuestions.byId(course);

            assertThat(questions).isNotEmpty();
            assertThat(course.blocks().flatMap(block -> CourseQuestions.id(block).stream())).allSatisfy(id ->
                    assertThat(questions.get(id)).isSameAs(CourseQuestions.find(course, id).orElseThrow()));
        }
    }
}
